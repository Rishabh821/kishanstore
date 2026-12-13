import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { sendEmail } from "./email";
import { parseServiceFields, validateInputs } from "./service-fields";

export type PlaceOrderResult =
  | { ok: true; number: number }
  | { ok: false; error?: string; fieldErrors?: Record<string, string> };

class OrderError extends Error {}

export async function placeOrder(
  user: { id: string; email: string; role: string },
  serviceId: string,
  rawInputs: Record<string, unknown>,
): Promise<PlaceOrderResult> {
  const service = await db.service.findFirst({
    where: { id: serviceId, active: true, category: { active: true } },
  });
  if (!service) return { ok: false, error: "This service is not available" };

  const { values, errors } = validateInputs(parseServiceFields(service.fields), rawInputs);
  if (Object.keys(errors).length) return { ok: false, fieldErrors: errors };

  const price =
    user.role === "RESELLER" && service.resellerPrice != null ? service.resellerPrice : service.price;

  let order;
  try {
    order = await db.$transaction(async (tx) => {
      // Lock the user row so two orders cannot spend the same credits.
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;

      const sum = await tx.ledgerEntry.aggregate({ where: { userId: user.id }, _sum: { amount: true } });
      if ((sum._sum.amount ?? 0) < price) {
        throw new OrderError("Not enough credits. Add credits to your wallet and try again.");
      }

      let key: { id: string; key: string } | undefined;
      if (service.deliveryType === "LICENSE_KEY") {
        // Claim one unused key; SKIP LOCKED keeps parallel buyers from waiting on each other.
        const rows = await tx.$queryRaw<{ id: string; key: string }[]>`
          SELECT id, key FROM "LicenseKey"
          WHERE "serviceId" = ${service.id} AND "orderId" IS NULL
          ORDER BY "createdAt" LIMIT 1 FOR UPDATE SKIP LOCKED`;
        key = rows[0];
        if (!key) throw new OrderError("This item is out of stock right now.");
      }

      const created = await tx.order.create({
        data: {
          userId: user.id,
          serviceId: service.id,
          price,
          inputs: values,
          status: key ? "COMPLETED" : "PENDING",
          result: key?.key,
          completedAt: key ? new Date() : null,
        },
      });
      if (key) {
        await tx.licenseKey.update({
          where: { id: key.id },
          data: { orderId: created.id, usedAt: new Date() },
        });
      }
      await tx.ledgerEntry.create({
        data: {
          userId: user.id,
          type: "DEBIT",
          amount: -price,
          orderId: created.id,
          idempotencyKey: `order:${created.id}`,
          note: `Order #${created.number}: ${service.name}`,
        },
      });
      return created;
    });
  } catch (e) {
    if (e instanceof OrderError) return { ok: false, error: e.message };
    console.error("placeOrder failed", e);
    return { ok: false, error: "Could not place the order. You have not been charged." };
  }

  await sendEmail({
    to: user.email,
    subject: `Order #${order.number} ${order.status === "COMPLETED" ? "completed" : "received"}`,
    text: `Your order for ${service.name} was ${order.status === "COMPLETED" ? "delivered" : "received"}.`,
  });
  return { ok: true, number: order.number };
}

async function notify(orderId: string, verb: string) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    select: { number: true, user: { select: { email: true } }, service: { select: { name: true } } },
  });
  if (o) {
    await sendEmail({
      to: o.user.email,
      subject: `Order #${o.number} ${verb}`,
      text: `Your order for ${o.service.name} was ${verb}.`,
    });
  }
}

async function audit(tx: Prisma.TransactionClient, actorId: string, action: string, orderId: string) {
  await tx.auditLog.create({ data: { actorId, action, target: `order:${orderId}` } });
}

export async function startOrder(orderId: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({
      where: { id: orderId, status: "PENDING" },
      data: { status: "PROCESSING" },
    });
    if (r.count) await audit(tx, actorId, "order.start", orderId);
    return r.count === 1;
  });
}

export async function completeOrder(orderId: string, result: string, actorId: string) {
  const done = await db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PENDING", "PROCESSING"] } },
      data: { status: "COMPLETED", result, completedAt: new Date() },
    });
    if (r.count) await audit(tx, actorId, "order.complete", orderId);
    return r.count === 1;
  });
  if (done) await notify(orderId, "completed");
  return done;
}

// Rejecting returns the credits. The status change and the refund commit
// together, and only an open order can be rejected, so a refund happens once.
export async function rejectOrder(orderId: string, reason: string, actorId: string) {
  const done = await db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PENDING", "PROCESSING"] } },
      data: { status: "REJECTED", rejectReason: reason },
    });
    if (r.count === 0) return false;
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    await tx.ledgerEntry.create({
      data: {
        userId: order.userId,
        type: "REFUND",
        amount: order.price,
        orderId,
        idempotencyKey: `refund:${orderId}`,
        note: `Refund for order #${order.number}`,
      },
    });
    await audit(tx, actorId, "order.reject", orderId);
    return true;
  });
  if (done) await notify(orderId, "rejected and refunded");
  return done;
}
