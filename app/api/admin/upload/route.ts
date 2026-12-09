import { NextRequest, NextResponse } from "next/server";
import { Binary } from "mongodb";
import { isAdmin } from "@/lib/auth/admin";
import { getDb } from "@/lib/db/client";
import { randomUUID } from "node:crypto";

export async function POST(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };

  const authorized = await isAdmin();
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400, headers });
    }

    const mimeType = file.type || "image/jpeg";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json({ error: "Only image files are allowed" }, { status: 400, headers });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let extension = "jpg";
    if (file instanceof File && file.name) {
      const parts = file.name.split(".");
      if (parts.length > 1) {
        extension = parts.pop()?.toLowerCase() || "jpg";
      }
    } else if (mimeType.includes("png")) {
      extension = "png";
    } else if (mimeType.includes("webp")) {
      extension = "webp";
    }

    const filename = `prod-${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;
    const db = await getDb();

    await db.collection("uploads").insertOne({
      filename,
      mimeType,
      data: new Binary(buffer),
      createdAt: new Date(),
    });

    return NextResponse.json(
      {
        success: true,
        url: `/api/uploads/${filename}`,
        filename,
      },
      { headers }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process image upload" },
      { status: 500, headers }
    );
  }
}