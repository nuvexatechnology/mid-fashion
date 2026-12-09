import "server-only";
import type { Product, Category } from "@/types/store";
import { getDb } from "./client";

interface ProductDoc {
  id: string;
  slug: string;
  category: string;
  data: Product;
  version: number;
}

interface CategoryDoc {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export async function getProducts(): Promise<Product[]> {
  const db = await getDb();
  const docs = await db.collection<ProductDoc>("products").find({}).sort({ id: 1 }).toArray();
  return docs.map((row) => ({ ...row.data, version: row.version ?? 1 })) as Product[];
}

export async function getFeaturedProducts(): Promise<Product[]> {
  return (await getProducts()).filter((product) => product.isFeatured);
}

export async function getCategories(): Promise<Category[]> {
  const db = await getDb();
  const docs = await db.collection<CategoryDoc>("categories").find({}).sort({ name: 1 }).toArray();
  return docs.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description || "",
    createdAt: row.createdAt || "",
    updatedAt: row.updatedAt || "",
  }));
}