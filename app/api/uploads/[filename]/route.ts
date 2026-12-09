import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await context.params;
    const db = await getDb();
    const file = await db.collection("uploads").findOne({ filename });
    if (!file || !file.data) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const buffer = Buffer.isBuffer(file.data)
      ? file.data
      : Buffer.from((file.data as { buffer: Uint8Array }).buffer);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": (file.mimeType as string) || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Unable to load image" }, { status: 500 });
  }
}