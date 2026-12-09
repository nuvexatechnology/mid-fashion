import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin, isSameOrigin } from "@/lib/auth/admin";
import { getDb } from "@/lib/db/client";
import { getProducts } from "@/lib/db/catalog";
import { productInput } from "@/lib/validators/store";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(
      { success: true, products: await getProducts() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "Catalog unavailable" }, { status: 503 });
  }
}

async function save(request: NextRequest, update: boolean) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isSameOrigin(request)) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  try {
    const body = await request.json();
    const parsed = productInput.safeParse(body);
    if (!parsed.success) {
      const errorMsg = parsed.error.issues
        .map((i) => `${i.path.length ? i.path.join(".") + ": " : ""}${i.message}`)
        .join("; ");
      console.error("Product validation error:", errorMsg);
      return NextResponse.json(
        { error: `Invalid product details: ${errorMsg}`, details: parsed.error.issues },
        { status: 400 }
      );
    }

    const db = await getDb();
    const productsCol = db.collection("products");
    const id = update ? body.id : `prod-${randomUUID()}`;
    if (typeof id !== "string" || (update && !Number.isInteger(body.version))) {
      return NextResponse.json({ error: "Refresh the product before editing." }, { status: 400 });
    }

    const previous = update ? await productsCol.findOne({ id }) : null;
    if (update && !previous) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const product = {
      details: [],
      rating: 0,
      reviewCount: 0,
      isFeatured: false,
      isNewArrival: true,
      tags: [],
      ...previous?.data,
      ...parsed.data,
      id,
      originalPrice: parsed.data.originalPrice ?? null,
      colorImages: parsed.data.colorImages ?? null,
      inStock: parsed.data.variants.some((v) => v.stock > 0),
    };

    if (update) {
      try {
        const updated = await productsCol.findOneAndUpdate(
          { id, version: body.version },
          {
            $set: { slug: product.slug, category: product.category, data: product },
            $inc: { version: 1 },
          },
          { returnDocument: "after" }
        );
        if (!updated) {
          return NextResponse.json(
            { error: "Stock or product details changed. Reload before saving." },
            { status: 409 }
          );
        }
        return NextResponse.json({
          success: true,
          product: { ...updated.data, version: updated.version },
        });
      } catch (err: unknown) {
        return NextResponse.json(
          { error: `Product could not be saved. ${(err as Error)?.message || "Check category and unique slug."}` },
          { status: 409 }
        );
      }
    } else {
      const doc = {
        id,
        slug: product.slug,
        category: product.category,
        data: product,
        version: 1,
      };
      try {
        await productsCol.insertOne(doc);
        return NextResponse.json({
          success: true,
          product: { ...doc.data, version: doc.version },
        });
      } catch (err: unknown) {
        return NextResponse.json(
          { error: `Product could not be saved. ${(err as Error)?.message || "Check category and unique slug."}` },
          { status: 409 }
        );
      }
    }
  } catch (err: unknown) {
    console.error("Error saving product:", err);
    return NextResponse.json(
      { error: `Unable to save product: ${(err as Error)?.message || "Server error"}` },
      { status: 503 }
    );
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
  if (!id) return NextResponse.json({ error: "Product ID required" }, { status: 400 });
  try {
    const db = await getDb();
    await db.collection("products").deleteOne({ id });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete product" }, { status: 503 });
  }
}