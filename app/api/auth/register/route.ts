import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { isSameOrigin } from "@/lib/auth/admin";
import {
  USER_COOKIE,
  USER_COOKIE_OPTIONS,
  phoneToUserEmail,
  normalizePhone,
  isUserAuthAvailable,
} from "@/lib/auth/user";
import { hashPassword, signSessionToken } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { userRegisterSchema } from "@/lib/validators/user";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };

  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers });
  }

  if (!isUserAuthAvailable()) {
    return NextResponse.json(
      { error: "Authentication service is currently unavailable" },
      { status: 503, headers }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request data" }, { status: 400, headers });
  }

  const validation = userRegisterSchema.safeParse(body);
  if (!validation.success) {
    const errorMsg = validation.error.issues[0]?.message || "Invalid input";
    return NextResponse.json({ error: errorMsg }, { status: 400, headers });
  }

  const { name, mobileNumber, password } = validation.data;
  const userEmail = phoneToUserEmail(mobileNumber);
  const cleanPhone = normalizePhone(mobileNumber);

  try {
    const db = await getDb();
    const usersCol = db.collection("users");

    const existing = await usersCol.findOne({
      $or: [{ phone: cleanPhone }, { email: userEmail }],
    });
    if (existing) {
      return NextResponse.json(
        { error: "A user with this mobile number is already registered. Please sign in instead." },
        { status: 409, headers }
      );
    }

    const userId = `usr-${randomUUID()}`;
    const now = new Date().toISOString();
    await usersCol.insertOne({
      id: userId,
      role: "customer",
      name,
      phone: cleanPhone,
      email: userEmail,
      passwordHash: hashPassword(password),
      createdAt: now,
      lastSignInAt: now,
    });

    const maxAge = 30 * 24 * 3600;
    const { token, expiresAt } = signSessionToken(
      {
        sub: userId,
        role: "customer",
        name,
        phone: cleanPhone,
        email: userEmail,
      },
      maxAge
    );

    const response = NextResponse.json(
      {
        success: true,
        message: "Account registered successfully",
        user: {
          id: userId,
          name,
          phone: cleanPhone,
        },
      },
      { headers }
    );

    response.cookies.set(USER_COOKIE, token, {
      ...USER_COOKIE_OPTIONS,
      expires: new Date(expiresAt * 1000),
      maxAge,
    });

    return response;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Registration failed. Please try again." },
      { status: 500, headers }
    );
  }
}