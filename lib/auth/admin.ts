import "server-only";

import { cookies } from "next/headers";
import { verifySessionToken } from "./session";

export const ADMIN_COOKIE = "midfashion_admin_session";
export const ADMIN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function isAdminLoginConfigured(): boolean {
  const hasDb = Boolean(process.env.MONGODB_URI);
  const hasEnvAdmin = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);
  return hasDb || hasEnvAdmin;
}

export async function isAdmin(): Promise<boolean> {
  try {
    const token = (await cookies()).get(ADMIN_COOKIE)?.value;
    if (!token) return false;
    const payload = verifySessionToken(token);
    return payload?.role === "admin";
  } catch {
    return false;
  }
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) throw new Error("Unauthorized");
}

export function isSameOrigin(request: Request): boolean {
  try {
    const origin = request.headers.get("origin");
    if (!origin || origin === "null") return false;
    // Match the actual origin (including local development ports), not forwarded headers.
    if (origin === new URL(request.url).origin) return true;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    return !!appUrl && origin === new URL(appUrl).origin;
  } catch {
    return false;
  }
}