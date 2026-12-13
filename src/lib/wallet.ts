import "server-only";
import { db } from "./db";

export const TOPUP_MIN_RUPEES = 50;
export const TOPUP_MAX_RUPEES = 50_000;

type CapturedPayment = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  method?: string;
};

export type CreditResult = "credited" | "already_credited" | "unknown_order" | "mismatch";

// Credits a captured top-up exactly once. Safe to call from both the checkout
// confirmation and the webhook, in any order and any number of times.
export async function creditCapturedTopup(rp: CapturedPayment): Promise<CreditResult> {
  if (!rp.order_id) return "unknown_order";
  const payment = await db.payment.findUnique({ where: { razorpayOrderId: rp.order_id } });
  if (!payment || payment.purpose !== "TOPUP") return "unknown_order";
  // The amount credited is always ours, and must equal what Razorpay captured.
  if (rp.amount !== payment.amount || rp.currency !== payment.currency) return "mismatch";

  return db.$transaction(async (tx) => {
    // Only one caller can move the row out of CREATED/FAILED; others see count 0.
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: { in: ["CREATED", "FAILED"] } },
      data: { status: "CAPTURED", razorpayPaymentId: rp.id, method: rp.method },
    });
    if (claimed.count === 0) return "already_credited";

    await tx.ledgerEntry.create({
      data: {
        userId: payment.userId,
        type: "CREDIT",
        amount: payment.amount,
        paymentId: payment.id,
        idempotencyKey: `topup:${payment.id}`,
        note: "Wallet top-up",
      },
    });
    return "credited";
  });
}

export async function markTopupFailed(orderId: string | null) {
  if (!orderId) return;
  await db.payment.updateMany({
    where: { razorpayOrderId: orderId, status: "CREATED" },
    data: { status: "FAILED" },
  });
}
