import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import { calculateTotals } from "../lib/pricing.ts";
import { cartInput, checkoutInput, productInput } from "../lib/validators/store.ts";

const require = createRequire(import.meta.url);
const address = { firstName: "Test", lastName: "Buyer", phone: "919999999999", email: "test@example.com", address: "Test street", city: "Test city", state: "Test state", pincode: "123456", paymentMethod: "whatsapp" };
const product = { id: "test-product", name: "Test shirt", slug: "test-shirt", category: "T-Shirts", price: 45, sizes: ["M"], colors: [{ name: "Black", hex: "#000000" }], variants: [{ id: "variant-m", size: "M", color: { name: "Black", hex: "#000000" }, stock: 3, price: 60 }], images: ["/test.jpg"], tags: [], details: [], rating: 0, reviewCount: 0, inStock: true };
const line = { productId: product.id, size: "M", color: "Black", quantity: 1 };

test("shipping boundary and runtime validation reject malformed checkout data", () => {
  assert.deepEqual(calculateTotals(1000), { subtotal: 1000, discount: 0, shipping: 0, tax: 50, total: 1050 });
  assert.equal(calculateTotals(500).shipping, 70);
  assert.equal(checkoutInput.safeParse(address).success, true);
  for (const phone of ["", "abc", "1234"]) assert.equal(checkoutInput.safeParse({ ...address, phone }).success, false);
  for (const quantity of [-1, 0, 0.5, Infinity, 101, "1"]) assert.equal(cartInput.safeParse([{ product: { id: product.id }, selectedSize: "M", selectedColor: { name: "Black" }, quantity }]).success, false);
  assert.equal(productInput.safeParse(product).success, true);
  assert.equal(productInput.safeParse({ ...product, price: "abc" }).success, false);
  assert.equal(productInput.safeParse({ ...product, variants: [...product.variants, ...product.variants] }).success, false);
});

function load(relative, mocks) {
  const source = readFileSync(new URL(relative, import.meta.url), "utf8");
  const exports = {};
  runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, process: { env: { STORE_WHATSAPP_NUMBER: "919999999999" } },
    require: name => name in mocks ? mocks[name] : require(name),
  });
  return exports;
}

function createInMemoryMongoDb(initialProducts = []) {
  const collections = {
    products: initialProducts.map(p => structuredClone({ id: p.id, slug: p.slug, category: p.category, data: p, version: 1 })),
    orders: [],
  };

  return {
    collections,
    collection(name) {
      const col = collections[name] || (collections[name] = []);
      return {
        findOne: async (query) => {
          return col.find(doc => Object.entries(query).every(([k, v]) => doc[k] === v)) || null;
        },
        insertOne: async (doc) => {
          if (doc.requestId && col.some(d => d.requestId === doc.requestId)) {
            const err = new Error("Duplicate key");
            err.code = 11000;
            throw err;
          }
          col.push(structuredClone(doc));
          return { insertedId: doc.id };
        },
        findOneAndUpdate: async (filter, update) => {
          const doc = col.find(d => {
            if (filter.id && d.id !== filter.id) return false;
            const elemMatch = filter["data.variants"]?.$elemMatch;
            if (elemMatch) {
              return d.data.variants.some(v => v.id === elemMatch.id && v.stock >= elemMatch.stock.$gte);
            }
            return true;
          });
          if (!doc) return null;
          if (update.$inc) {
            for (const [k, delta] of Object.entries(update.$inc)) {
              if (k === "data.variants.$.stock") {
                const elemId = filter["data.variants"].$elemMatch.id;
                const variant = doc.data.variants.find(v => v.id === elemId);
                variant.stock += delta;
              } else if (k === "version") {
                doc.version += delta;
              }
            }
          }
          return structuredClone(doc);
        },
        updateOne: async (filter, update) => {
          const doc = col.find(d => {
            if (filter.id && d.id !== filter.id) return false;
            return true;
          });
          if (!doc) return { modifiedCount: 0 };
          if (update.$inc) {
            for (const [k, delta] of Object.entries(update.$inc)) {
              if (k === "data.variants.$.stock") {
                const elemMatch = filter["data.variants"]?.$elemMatch;
                const vid = filter["data.variants.id"];
                const variant = vid
                  ? doc.data.variants.find(v => v.id === vid)
                  : doc.data.variants.find(v => v.size === elemMatch.size && v.color.name === elemMatch["color.name"]);
                if (variant) variant.stock += delta;
              } else if (k === "version") {
                doc.version += delta;
              }
            }
          }
          if (update.$set) {
            for (const [k, val] of Object.entries(update.$set)) {
              if (k === "data.inStock") doc.data.inStock = val;
              else if (k === "data") doc.data = structuredClone(val);
            }
          }
          return { modifiedCount: 1 };
        },
      };
    },
  };
}

test("MongoDB store enforces stock, trusted prices, retries, and cancellation restock", async () => {
  const db = createInMemoryMongoDb([product]);
  const mocks = {
    "server-only": {},
    "@/lib/auth/admin": { requireAdmin: async () => {} },
    "@/lib/pricing": { calculateTotals },
    "./client": { getDb: async () => db },
  };
  const store = load("../lib/db/store.ts", mocks);
  const stock = () => db.collections.products[0].data.variants[0].stock;

  const requestId = randomUUID();
  const order = await store.createOrderInDb(address, [{ ...line, price: 0, product: { price: 0 } }], requestId);
  assert.equal(order.subtotal, 60);
  assert.equal(order.items[0].product.price, 60);
  assert.equal(order.total, 133); // 60 + 70 shipping + 3 tax
  assert.equal(stock(), 2);

  // Idempotent retry returns same order without double-decrementing stock
  const retry = await store.createOrderInDb(address, [{ ...line, price: 0, product: { price: 0 } }], requestId);
  assert.equal(retry.id, order.id);
  assert.equal(stock(), 2);

  await assert.rejects(store.createOrderInDb(address, [line], requestId), /changed/);
  await assert.rejects(store.createOrderInDb(address, [{ ...line, quantity: 3 }], randomUUID()), /Insufficient stock/);
  assert.equal(stock(), 2);

  await assert.rejects(store.createOrderInDb(address, [line, { ...line, productId: "missing" }], randomUUID()), /Product unavailable/);
  assert.equal(stock(), 2, "rollback restores earlier line reservation");

  await store.updateOrderStatusDb(order.id, "CANCELLED");
  assert.equal(stock(), 3);
  await store.updateOrderStatusDb(order.id, "CANCELLED");
  assert.equal(stock(), 3, "repeated cancellation does not double-restock");
  await assert.rejects(store.updateOrderStatusDb(order.id, "NEW"), /cannot be reopened/);
});

test("all admin action and API entrypoints reject unauthenticated calls before data access", async () => {
  const mocks = {
    "server-only": {},
    "@/lib/auth/admin": { isAdmin: async () => false, isSameOrigin: () => true },
    "@/lib/db/client": { getDb: async () => { throw new Error("Database must not be touched"); } },
    "@/lib/db/catalog": {}, "@/lib/db/store": {}, "@/lib/validators/store": {}, "@/lib/cashfree": {},
  };
  const actions = load("../actions/order.ts", mocks);
  for (const name of ["getAdminOrdersAction", "updateOrderStatusAction", "addIndiaPostTrackingAction", "updateAdminNotesAction"]) {
    assert.equal((await actions[name]()).error, "Unauthorized");
  }
  for (const path of ["products", "categories"]) {
    const route = load(`../app/api/admin/${path}/route.ts`, mocks);
    for (const method of ["GET", "POST", "PUT", "DELETE"]) {
      assert.equal((await route[method](new Request(`http://localhost/api/admin/${path}`, { headers: { authorization: "Bearer x" } }))).status, 401);
    }
  }
});

test("tracking requires exact normalized phone and excludes private customer fields", async () => {
  const order = { id: "ORD-" + randomUUID().toUpperCase(), createdAt: new Date().toISOString(), items: [], subtotal: 60, discount: 0, shipping: 70, tax: 3, total: 133, status: "NEW", shippingAddress: address, adminNotes: "PRIVATE" };
  let queries = 0;
  const mocks = {
    "server-only": {},
    "@/lib/auth/admin": { requireAdmin: async () => {} },
    "@/lib/pricing": { calculateTotals },
    "./client": {
      getDb: async () => ({
        collection: () => ({
          findOne: async (query) => {
            queries++;
            return query.phone === address.phone && query.id === order.id ? { data: order } : null;
          },
        }),
      }),
    },
  };
  const repository = load("../lib/db/store.ts", mocks);
  for (const phone of ["", "abc", "1234"]) assert.equal(await repository.getOrderByIdAndPhone(order.id, phone), null);
  assert.equal(queries, 0);
  assert.equal(await repository.getOrderByIdAndPhone(order.id, "99999999"), null);
  const result = await repository.getOrderByIdAndPhone(order.id, "+91 99999 99999");
  assert.equal(result.id, order.id);
  assert.equal("adminNotes" in result, false);
  assert.equal("shippingAddress" in result, false);
});