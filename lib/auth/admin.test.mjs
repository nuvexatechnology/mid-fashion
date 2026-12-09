import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { runInNewContext } from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const { NextRequest, NextResponse } = require("next/server");

function setup() {
  const env = {
    NODE_ENV: "production",
    ADMIN_EMAIL: "admin@example.com",
    ADMIN_PASSWORD: "test-password",
    AUTH_SECRET: "unit-test-secret",
  };
  const state = {
    token: "",
    throws: false,
    users: [],
  };

  function load(relative, extraMocks = {}) {
    const source = readFileSync(new URL(relative, import.meta.url), "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    const exports = {};
    const mocks = {
      "server-only": {},
      "next/server": { NextRequest, NextResponse },
      "next/headers": {
        cookies: async () => ({
          get: () => (state.token ? { value: state.token } : undefined),
        }),
      },
      "@/lib/db/client": {
        isDbConfigured: () => Boolean(env.MONGODB_URI),
        getDb: async () => {
          if (state.throws) throw new Error("backend-secret");
          return {
            collection: () => ({
              findOne: async (query) =>
                state.users.find(
                  (u) => u.email === query.email && (!query.role || u.role === query.role)
                ) || null,
            }),
          };
        },
      },
      ...extraMocks,
    };

    runInNewContext(outputText, {
      exports,
      process: { env },
      URL,
      Date,
      Buffer,
      require: (name) => {
        if (name in mocks) return mocks[name];
        return require(name);
      },
    });
    return exports;
  }

  const session = load("./session.ts");
  const admin = load("./admin.ts", { "./session": session });
  return { admin, session, env, state, load: (rel) => load(rel, { "@/lib/auth/admin": admin, "@/lib/auth/session": session }) };
}

function request(path, origin = "http://localhost:3002", body = { email: "admin@example.com", password: "test-password" }) {
  return new NextRequest(`http://localhost:3002/api/admin/auth/${path}`, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", Cookie: "midfashion_admin_session=access-token" },
    body: JSON.stringify(body),
  });
}

test("admin authorization validates signed token, checks role=admin, and fails closed", async () => {
  const { admin, session, state } = setup();
  state.token = session.signSessionToken({ sub: "env-admin", role: "admin", email: "admin@example.com" }, 3600).token;
  assert.equal(await admin.isAdmin(), true);
  await admin.requireAdmin();

  state.token = session.signSessionToken({ sub: "user-1", role: "customer", email: "user@example.com" }, 3600).token;
  assert.equal(await admin.isAdmin(), false);
  await assert.rejects(admin.requireAdmin(), /Unauthorized/);

  state.token = session.signSessionToken({ sub: "env-admin", role: "admin" }, -10).token;
  assert.equal(await admin.isAdmin(), false);

  state.token = "tampered.token";
  assert.equal(await admin.isAdmin(), false);

  state.token = "";
  assert.equal(await admin.isAdmin(), false);
});

test("origin guard preserves local ports and allows only exact request/configured origins", () => {
  const { admin, env } = setup();
  assert.equal(admin.isSameOrigin(request("login")), true);
  for (const origin of ["http://localhost:3000", "https://evil.example", "null", ""]) {
    assert.equal(admin.isSameOrigin(request("login", origin)), false);
  }
  env.NEXT_PUBLIC_APP_URL = "https://shop.example/";
  assert.equal(admin.isSameOrigin(request("login", "https://shop.example")), true);
  assert.equal(admin.isSameOrigin(request("login", "https://shop.example.evil")), false);
});

test("login sets a short-lived strict HttpOnly cookie", async () => {
  const { load } = setup();
  const response = await load("../../app/api/admin/auth/login/route.ts").POST(request("login"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  const cookie = response.cookies.get("midfashion_admin_session");
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, "strict");
  assert.equal(cookie.secure, true);
  assert.ok(cookie.maxAge > 0 && cookie.maxAge <= 3600);
});

test("login rejects cross-origin, missing config, invalid input, wrong password, and DB errors", async () => {
  const { load, state, env } = setup();
  const { POST } = load("../../app/api/admin/auth/login/route.ts");
  assert.equal((await POST(request("login", "https://evil.example"))).status, 403);

  env.ADMIN_EMAIL = "";
  env.ADMIN_PASSWORD = "";
  env.MONGODB_URI = "";
  assert.equal((await POST(request("login"))).status, 503);

  env.ADMIN_EMAIL = "admin@example.com";
  env.ADMIN_PASSWORD = "test-password";
  assert.equal((await POST(request("login", undefined, null))).status, 400);

  const denied = await POST(request("login", undefined, { email: "admin@example.com", password: "wrong" }));
  assert.equal(denied.status, 401);
  assert.equal(denied.cookies.get("midfashion_admin_session"), undefined);

  env.MONGODB_URI = "mongodb://localhost:27017/midfashion";
  state.throws = true;
  const unavailable = await POST(request("login"));
  assert.equal(unavailable.status, 503);
  assert.doesNotMatch(await unavailable.text(), /backend-secret/);
});

test("session endpoint is uncached and rejects an invalid session", async () => {
  const { load, session, state } = setup();
  const { GET } = load("../../app/api/admin/auth/session/route.ts");
  state.token = session.signSessionToken({ sub: "env-admin", role: "admin" }, 3600).token;
  assert.equal((await GET()).status, 200);

  state.token = session.signSessionToken({ sub: "user-1", role: "customer" }, 3600).token;
  const response = await GET();
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await response.json()).authenticated, false);
});

test("logout enforces origin and clears the cookie", async () => {
  const { load } = setup();
  const { POST } = load("../../app/api/admin/auth/logout/route.ts");
  assert.equal((await POST(request("logout", "https://evil.example"))).status, 403);
  const response = await POST(request("logout"));
  assert.equal(response.status, 200);
  assert.equal(response.cookies.get("midfashion_admin_session").maxAge, 0);
});