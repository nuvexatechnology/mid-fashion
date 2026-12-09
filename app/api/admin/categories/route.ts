import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin, isSameOrigin } from "@/lib/auth/admin";
import { getCategories } from "@/lib/db/catalog";
import { getDb } from "@/lib/db/client";
import { categoryInput } from "@/lib/validators/store";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json({ success: true, categories: await getCategories() });
  } catch {
    return NextResponse.json({ error: "Categories unavailable" }, { status: 503 });
  }
}

async function save(request: NextRequest, update: boolean) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const body = await request.json();
    const parsed = categoryInput.safeParse(body);
    if (!parsed.success || (update && typeof body.id !== "string")) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    const now = new Date().toISOString();
    const db = await getDb();
    const categoriesCol = db.collection("categories");

    if (update) {
      const existing = await categoriesCol.findOne({ id: body.id });
      if (!existing) {
        return NextResponse.json({ error: "Category not found" }, { status: 404 });
      }
      if (existing.name !== parsed.data.name) {
        const assignedCount = await db.collection("products").countDocuments({ category: existing.name });
        if (assignedCount > 0) {
          return NextResponse.json(
            { error: "Category name/slug must be unique. Assigned categories cannot be renamed." },
            { status: 409 }
          );
        }
      }
      try {
        const updated = await categoriesCol.findOneAndUpdate(
          { id: body.id },
          { $set: { ...parsed.data, updatedAt: now } },
          { returnDocument: "after" }
        );
        return NextResponse.json({ success: true, category: updated });
      } catch {
        return NextResponse.json(
          { error: "Category name/slug must be unique. Assigned categories cannot be renamed." },
          { status: 409 }
        );
      }
    } else {
      const doc = {
        ...parsed.data,
        id: `cat-${randomUUID()}`,
        createdAt: now,
        updatedAt: now,
      };
      try {
        await categoriesCol.insertOne(doc);
        return NextResponse.json({ success: true, category: doc });
      } catch {
        return NextResponse.json(
          { error: "Category name/slug must be unique. Assigned categories cannot be renamed." },
          { status: 409 }
        );
      }
    }
  } catch {
    return NextResponse.json({ error: "Unable to save category" }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  return save(request, false);
}
export async function PUT(request: NextRequest) {
  return save(request, true);
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Category ID required" }, { status: 400 });
  try {
    const db = await getDb();
    const cat = await db.collection("categories").findOne({ id });
    if (cat) {
      const assignedCount = await db.collection("products").countDocuments({ category: cat.name });
      if (assignedCount > 0) {
        return NextResponse.json({ error: "Reassign products before deleting this category." }, { status: 409 });
      }
    }
    await db.collection("categories").deleteOne({ id });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete category" }, { status: 503 });
  }
}