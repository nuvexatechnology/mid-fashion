import "server-only";

import { cookies } from "next/headers";
import { verifySessionToken } from "./session";

export const USER_COOKIE = "midfashion_user_session";
export const USER_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export interface UserSession {
  id: string;
  name: string;
  phone: string;
  email: string;
}

/**
 * Normalizes phone numbers to standard 10-15 digit string
 */
export function normalizePhone(phone: string): string {
  return (phone || "").replace(/\D/g, "");
}

/**
 * Maps a phone number to an internal user email
 */
export function phoneToUserEmail(phone: string): string {
  const clean = normalizePhone(phone);
  return `user_${clean}@midfashion.user`;
}

export function isUserAuthAvailable(): boolean {
  return Boolean(process.env.MONGODB_URI);
}

export async function getCurrentUser(): Promise<UserSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(USER_COOKIE)?.value;
    if (!token) return null;

    const payload = verifySessionToken(token);
    if (!payload || payload.role !== "customer") return null;

    return {
      id: payload.sub,
      name: payload.name || "Customer",
      phone: normalizePhone(payload.phone || ""),
      email: payload.email || "",
    };
  } catch {
    return null;
  }
}