import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_OPTIONS,
  isAdminLoginConfigured,
  isSameOrigin,
} from "@/lib/auth/admin";
import { signSessionToken, verifyPassword } from "@/lib/auth/session";
import { getDb, isDbConfigured } from "@/lib/db/client";

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers });
  }
  if (!isAdminLoginConfigured()) {
    return NextResponse.json({ error: "Admin login is unavailable" }, { status: 503, headers });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400, headers });
  }
  if (
    !body ||
    typeof body !== "object" ||
    !("email" in body) ||
    !("password" in body) ||
    typeof body.email !== "string" ||
    !body.email.trim() ||
    body.email.length > 320 ||
    typeof body.password !== "string" ||
    !body.password ||
    body.password.length > 4096
  ) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400, headers });
  }

  const email = body.email.trim().toLowerCase();
  const password = body.password;

  try {
    let adminId: string | null = null;

    if (isDbConfigured()) {
      const db = await getDb();
      const user = await db.collection("users").findOne({ email, role: "admin" });
      if (user && typeof user.passwordHash === "string" && verifyPassword(password, user.passwordHash)) {
        adminId = user.id as string;
      }
    }

    if (!adminId && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      if (
        safeEqualString(email, process.env.ADMIN_EMAIL.trim().toLowerCase()) &&
        safeEqualString(password, process.env.ADMIN_PASSWORD)
      ) {
        adminId = "env-admin";
      }
    }

    if (!adminId) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401, headers });
    }

    const { token, expiresAt } = signSessionToken(
      { sub: adminId, role: "admin", email },
      3600
    );

    const response = NextResponse.json({ success: true }, { headers });
    response.cookies.set(ADMIN_COOKIE, token, {
      ...ADMIN_COOKIE_OPTIONS,
      expires: new Date(expiresAt * 1000),
      maxAge: 3600,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Admin login is unavailable" }, { status: 503, headers });
  }
}