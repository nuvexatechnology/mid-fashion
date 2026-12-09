import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { randomBytes, randomUUID, scryptSync } from "node:crypto";
import ts from "typescript";
import { MongoClient } from "mongodb";

const { MONGODB_URI, MONGODB_DB, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!MONGODB_URI) {
  throw new Error("Configure MONGODB_URI before running seed-store.");
}

const client = new MongoClient(MONGODB_URI);
await client.connect();

try {
  const db = client.db(MONGODB_DB || undefined);
  const source = readFileSync(new URL("../lib/db/products-data.ts", import.meta.url), "utf8");
  const exports = {};
  runInNewContext(
    ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports }
  );

  const now = new Date().toISOString();
  const categories = [...new Set(exports.PRODUCTS.map((product) => product.category))].map((name) => ({
    id: `cat-${name.toLowerCase().replaceAll(" ", "-")}`,
    name,
    slug: name.toLowerCase().replaceAll(" ", "-"),
    description: "",
    createdAt: now,
    updatedAt: now,
  }));

  for (const cat of categories) {
    await db.collection("categories").updateOne(
      { name: cat.name },
      { $setOnInsert: cat },
      { upsert: true }
    );
  }

  for (const product of exports.PRODUCTS) {
    await db.collection("products").updateOne(
      { id: product.id },
      {
        $setOnInsert: {
          id: product.id,
          slug: product.slug,
          category: product.category,
          data: product,
          version: 1,
        },
      },
      { upsert: true }
    );
  }

  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    const email = ADMIN_EMAIL.trim().toLowerCase();
    const salt = randomBytes(16).toString("hex");
    const passwordHash = `${salt}:${scryptSync(ADMIN_PASSWORD, salt, 64).toString("hex")}`;
    await db.collection("users").updateOne(
      { email },
      {
        $setOnInsert: {
          id: `adm-${randomUUID()}`,
          role: "admin",
          name: "Admin",
          email,
          passwordHash,
          createdAt: now,
          lastSignInAt: now,
        },
      },
      { upsert: true }
    );
  }

  console.log("Missing starter products and categories inserted into MongoDB. Existing products and inventory were not overwritten.");
} finally {
  await client.close();
}