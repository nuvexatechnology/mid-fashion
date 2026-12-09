import "server-only";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

export interface SessionTokenPayload {
  sub: string;
  role: "admin" | "customer";
  email?: string;
  name?: string;
  phone?: string;
  exp: number;
}

function getAuthSecret(): string {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    process.env.MONGODB_URI;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }
  return createHmac("sha256", "midfashion-session-key").update(secret).digest("hex");
}

export function signSessionToken(payload: Omit<SessionTokenPayload, "exp">, ttlSeconds: number): {
  token: string;
  expiresAt: number;
} {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const fullPayload: SessionTokenPayload = { ...payload, exp: expiresAt };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getAuthSecret()).update(encoded).digest("base64url");
  return { token: `${encoded}.${sig}`, expiresAt };
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    if (!encoded || !sig) return null;

    const expectedSig = createHmac("sha256", getAuthSecret()).update(encoded).digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionTokenPayload;
    if (!decoded || typeof decoded.exp !== "number" || decoded.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!decoded.sub || (decoded.role !== "admin" && decoded.role !== "customer")) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const [salt, keyHex] = storedHash.split(":");
    if (!salt || !keyHex) return false;
    const keyBuf = Buffer.from(keyHex, "hex");
    const derived = scryptSync(password, salt, 64);
    return keyBuf.length === derived.length && timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}