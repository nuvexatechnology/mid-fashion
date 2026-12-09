import "server-only";
import { MongoClient, type Db } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesPromise: Promise<void> | undefined;
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI);
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Store database is not configured. Set MONGODB_URI.");
  }

  if (process.env.NODE_ENV === "development") {
    if (!globalThis._mongoClientPromise) {
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
      });
      globalThis._mongoClientPromise = client.connect();
    }
    return globalThis._mongoClientPromise;
  }

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
    });
    globalThis._mongoClientPromise = client.connect();
  }
  return globalThis._mongoClientPromise;
}

async function ensureIndexes(db: Db): Promise<void> {
  await Promise.all([
    db.collection("categories").createIndexes([
      { key: { id: 1 }, unique: true },
      { key: { name: 1 }, unique: true },
      { key: { slug: 1 }, unique: true },
    ]),
    db.collection("products").createIndexes([
      { key: { id: 1 }, unique: true },
      { key: { slug: 1 }, unique: true },
      { key: { category: 1 } },
    ]),
    db.collection("orders").createIndexes([
      { key: { id: 1 }, unique: true },
      { key: { requestId: 1 }, unique: true },
      { key: { phone: 1, createdAt: -1 } },
      { key: { createdAt: -1 } },
    ]),
    db.collection("users").createIndexes([
      { key: { id: 1 }, unique: true },
      { key: { email: 1 }, unique: true },
      { key: { phone: 1 }, unique: true, sparse: true },
    ]),
    db.collection("settings").createIndex({ id: 1 }, { unique: true }),
    db.collection("uploads").createIndex({ filename: 1 }, { unique: true }),
  ]);
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB || undefined;
  const db = client.db(dbName);
  if (!globalThis._mongoIndexesPromise) {
    globalThis._mongoIndexesPromise = ensureIndexes(db).catch((err) => {
      globalThis._mongoIndexesPromise = undefined;
      console.warn("MongoDB index initialization note:", err);
    });
  }
  await globalThis._mongoIndexesPromise;
  return db;
}