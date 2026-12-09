import "server-only";
import { randomUUID } from "node:crypto";
import type { CheckoutFormValues, CustomerOrder, Order, OrderStatus, IndiaPostTracking, Product, ProductVariant } from "@/types/store";
import { getDb } from "./client";
import { requireAdmin } from "@/lib/auth/admin";
import { calculateTotals } from "@/lib/pricing";

interface OrderDoc {
  id: string;
  requestId: string;
  requestData: {
    address: CheckoutFormValues;
    items: { productId: string; size: string; color: string; quantity: number }[];
  };
  phone: string;
  data: Order;
  createdAt: Date;
}

interface ProductDoc {
  id: string;
  slug: string;
  category: string;
  data: Product;
  version: number;
}

const VALID_STATUSES: OrderStatus[] = ["NEW", "CONFIRMED", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

export async function createOrderInDb(
  address: CheckoutFormValues,
  items: { productId: string; size: string; color: string; quantity: number }[],
  requestId: string
): Promise<Order> {
  if (!requestId || !Array.isArray(items) || items.length < 1 || items.length > 100) {
    throw new Error("One or more items are unavailable or this request has changed. Review your bag and try again.");
  }
  const cleanPhone = typeof address?.phone === "string" ? address.phone.replace(/\D/g, "") : "";
  if (!/^\d{8,15}$/.test(cleanPhone)) {
    throw new Error("Invalid phone number.");
  }

  const seenVariants = new Set<string>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw new Error("Invalid quantity.");
    }
    const key = `${item.productId}::${item.size}::${item.color}`;
    if (seenVariants.has(key)) {
      throw new Error("Duplicate variant in order.");
    }
    seenVariants.add(key);
  }

  const db = await getDb();
  const ordersCol = db.collection<OrderDoc>("orders");
  const productsCol = db.collection<ProductDoc>("products");
  const payload = { address, items };

  const existing = await ordersCol.findOne({ requestId });
  if (existing) {
    if (JSON.stringify(existing.requestData) !== JSON.stringify(payload)) {
      throw new Error("One or more items are unavailable or this request has changed. Review your bag and try again.");
    }
    const { adminNotes: _omit, ...safeOrder } = existing.data;
    return safeOrder as Order;
  }

  const reserved: { productId: string; variantId: string; quantity: number }[] = [];
  const lines: Order["items"] = [];
  let subtotal = 0;

  try {
    for (const item of items) {
      const productDoc = await productsCol.findOne({ id: item.productId });
      if (!productDoc) {
        throw new Error("Product unavailable.");
      }

      const variant = (productDoc.data.variants || []).find(
        (v: ProductVariant) => v.size === item.size && v.color?.name === item.color
      );
      if (!variant || variant.stock < item.quantity) {
        throw new Error("Insufficient stock.");
      }

      const unitPrice = typeof variant.price === "number" ? variant.price : productDoc.data.price;
      if (typeof unitPrice !== "number" || unitPrice < 0) {
        throw new Error("Invalid price.");
      }

      const updated = await productsCol.findOneAndUpdate(
        {
          id: item.productId,
          "data.variants": {
            $elemMatch: {
              id: variant.id,
              stock: { $gte: item.quantity },
            },
          },
        },
        {
          $inc: {
            "data.variants.$.stock": -item.quantity,
            version: 1,
          },
        },
        { returnDocument: "after" }
      );

      if (!updated) {
        throw new Error("Insufficient stock.");
      }

      reserved.push({ productId: item.productId, variantId: variant.id, quantity: item.quantity });

      const hasStock = (updated.data.variants || []).some((v: ProductVariant) => v.stock > 0);
      if (updated.data.inStock !== hasStock) {
        await productsCol.updateOne({ id: item.productId }, { $set: { "data.inStock": hasStock } });
      }

      subtotal += unitPrice * item.quantity;
      lines.push({
        id: `${productDoc.id}-${variant.id}`,
        product: { ...productDoc.data, price: unitPrice },
        selectedSize: variant.size,
        selectedColor: variant.color,
        quantity: item.quantity,
      });
    }

    const totals = calculateTotals(subtotal);
    const orderId = `ORD-${randomUUID().toUpperCase()}`;
    const order: Order = {
      id: orderId,
      createdAt: new Date().toISOString(),
      items: lines,
      shippingAddress: address,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shipping: totals.shipping,
      tax: totals.tax,
      total: totals.total,
      status: "NEW",
    };

    try {
      await ordersCol.insertOne({
        id: orderId,
        requestId,
        requestData: payload,
        phone: cleanPhone,
        data: order,
        createdAt: new Date(),
      });
    } catch (insertErr: unknown) {
      // Handle race on duplicate requestId
      const code = (insertErr as { code?: number })?.code;
      if (code === 11000) {
        const raced = await ordersCol.findOne({ requestId });
        if (raced) {
          for (const r of reserved) {
            await productsCol.updateOne(
              { id: r.productId, "data.variants.id": r.variantId },
              { $inc: { "data.variants.$.stock": r.quantity, version: 1 }, $set: { "data.inStock": true } }
            );
          }
          if (JSON.stringify(raced.requestData) !== JSON.stringify(payload)) {
            throw new Error("One or more items are unavailable or this request has changed. Review your bag and try again.");
          }
          const { adminNotes: _omit, ...safeOrder } = raced.data;
          return safeOrder as Order;
        }
      }
      throw insertErr;
    }

    return order;
  } catch (err) {
    // Roll back any reserved stock
    for (const r of reserved) {
      await productsCol.updateOne(
        { id: r.productId, "data.variants.id": r.variantId },
        { $inc: { "data.variants.$.stock": r.quantity, version: 1 }, $set: { "data.inStock": true } }
      );
    }
    throw new Error(
      err instanceof Error
        ? err.message
        : "Order storage is unavailable. Please retry with the same details."
    );
  }
}

export async function getOrderByIdAndPhone(orderId: string, phone: string): Promise<CustomerOrder | null> {
  const cleanPhone = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
  if (!/^\d{8,15}$/.test(cleanPhone)) return null;
  const db = await getDb();
  const doc = await db.collection<OrderDoc>("orders").findOne({
    id: orderId.trim().toUpperCase(),
    phone: cleanPhone,
  });
  if (!doc) return null;
  const order = doc.data;
  return {
    id: order.id,
    createdAt: order.createdAt,
    items: order.items,
    subtotal: order.subtotal,
    discount: order.discount,
    shipping: order.shipping,
    tax: order.tax,
    total: order.total,
    status: order.status,
    trackingInfo: order.trackingInfo,
  };
}

export async function getAllOrdersDb(): Promise<Order[]> {
  await requireAdmin();
  const db = await getDb();
  const docs = await db.collection<OrderDoc>("orders").find({}).sort({ createdAt: -1 }).toArray();
  return docs.map((row) => row.data);
}

async function updateOrder(
  orderId: string,
  patch: Partial<Pick<Order, "status" | "trackingInfo" | "adminNotes">>
): Promise<boolean> {
  await requireAdmin();
  const db = await getDb();
  const ordersCol = db.collection<OrderDoc>("orders");
  const productsCol = db.collection<ProductDoc>("products");

  const existing = await ordersCol.findOne({ id: orderId });
  if (!existing) return false;

  const oldData = existing.data;
  let newStatus: OrderStatus = patch.status ?? oldData.status;

  if (patch.trackingInfo && ["NEW", "CONFIRMED", "PROCESSING"].includes(newStatus)) {
    newStatus = "SHIPPED";
  }
  if (!VALID_STATUSES.includes(newStatus)) {
    throw new Error("Invalid status");
  }
  if (oldData.status === "CANCELLED" && (newStatus !== "CANCELLED" || patch.trackingInfo)) {
    throw new Error("Cancelled orders cannot be reopened");
  }

  if (newStatus === "CANCELLED" && oldData.status !== "CANCELLED") {
    if (["SHIPPED", "DELIVERED"].includes(oldData.status)) {
      throw new Error("Shipped orders require a manual return");
    }
    for (const item of oldData.items || []) {
      await productsCol.updateOne(
        {
          id: item.product.id,
          "data.variants": {
            $elemMatch: {
              size: item.selectedSize,
              "color.name": item.selectedColor.name,
            },
          },
        },
        {
          $inc: { "data.variants.$.stock": item.quantity, version: 1 },
          $set: { "data.inStock": true },
        }
      );
    }
  }

  const updatedData: Order = {
    ...oldData,
    ...patch,
    status: newStatus,
  };

  await ordersCol.updateOne({ id: orderId }, { $set: { data: updatedData } });
  return true;
}

export async function updateOrderStatusDb(orderId: string, status: OrderStatus) {
  return updateOrder(orderId, { status });
}

export async function addIndiaPostTrackingDb(orderId: string, tracking: IndiaPostTracking) {
  return updateOrder(orderId, { trackingInfo: tracking });
}

export async function updateAdminNotesDb(orderId: string, notes: string) {
  return updateOrder(orderId, { adminNotes: notes });
}