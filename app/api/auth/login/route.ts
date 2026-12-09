import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/auth/admin";
import {
  USER_COOKIE,
  USER_COOKIE_OPTIONS,
  phoneToUserEmail,
  normalizePhone,
  isUserAuthAvailable,
} from "@/lib/auth/user";
import { signSessionToken, verifyPassword } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { userLoginSchema } from "@/lib/validators/user";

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

  const validation = userLoginSchema.safeParse(body);
  if (!validation.success) {
    const errorMsg = validation.error.issues[0]?.message || "Invalid input";
    return NextResponse.json({ error: errorMsg }, { status: 400, headers });
  }

  const { mobileNumber, password } = validation.data;
  const userEmail = phoneToUserEmail(mobileNumber);
  const cleanPhone = normalizePhone(mobileNumber);

  try {
    const db = await getDb();
    const usersCol = db.collection("users");
    const user = await usersCol.findOne({
      role: { $ne: "admin" },
      $or: [{ phone: cleanPhone }, { email: userEmail }],
    });

    if (!user || typeof user.passwordHash !== "string" || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid mobile number or password" },
        { status: 401, headers }
      );
    }

    const name = (user.name as string) || "Customer";
    await usersCol.updateOne({ id: user.id }, { $set: { lastSignInAt: new Date().toISOString() } });

    const maxAge = 30 * 24 * 3600;
    const { token, expiresAt } = signSessionToken(
      {
        sub: user.id as string,
        role: "customer",
        name,
        phone: cleanPhone,
        email: (user.email as string) || userEmail,
      },
      maxAge
    );

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: user.id as string,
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
      { error: error instanceof Error ? error.message : "Login failed. Please try again." },
      { status: 500, headers }
    );
  }
}