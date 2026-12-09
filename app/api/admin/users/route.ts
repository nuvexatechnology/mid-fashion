import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth/admin";
import { getDb } from "@/lib/db/client";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };

  const authorized = await isAdmin();
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  try {
    const db = await getDb();
    const docs = await db
      .collection("users")
      .find({ role: { $ne: "admin" } })
      .sort({ createdAt: -1 })
      .toArray();

    const users = docs.map((u) => ({
      id: u.id as string,
      name: (u.name as string) || "Customer",
      phone:
        (u.phone as string) ||
        (typeof u.email === "string"
          ? u.email.replace(/@midfashion\.user$/, "").replace(/^user_/, "")
          : ""),
      email: (u.email as string) || "",
      createdAt: (u.createdAt as string) || new Date().toISOString(),
      lastSignInAt: (u.lastSignInAt as string) || (u.createdAt as string) || new Date().toISOString(),
    }));

    return NextResponse.json({ success: true, users }, { headers });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load users" },
      { status: 500, headers }
    );
  }
}