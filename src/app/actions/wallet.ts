"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser } from "@/lib/dal";
import { db } from "@/lib/db";
import {
  RazorpayNotConfiguredError,
  createOrder,
  fetchPayment,
  publicKeyId,
  verifyCheckoutSignature,
} from "@/lib/razorpay";
import { TOPUP_MAX_RUPEES, TOPUP_MIN_RUPEES, creditCapturedTopup } from "@/lib/wallet";

const AmountSchema = z
  .number()
  .int("Enter a whole number of rupees")
  .min(TOPUP_MIN_RUPEES, `Minimum top-up is ₹${TOPUP_MIN_RUPEES}`)
  .max(TOPUP_MAX_RUPEES, `Maximum top-up is ₹${TOPUP_MAX_RUPEES}`);

export type CreateTopupResult =
  | { ok: true; keyId: string; orderId: string; amount: number; name: string; email: string }
  | { ok: false; error: string };

export async function createTopup(rupees: number): Promise<CreateTopupResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Please log in again" };

  const parsed = AmountSchema.safeParse(rupees);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const amount = parsed.data * 100;

  try {
    const payment = await db.payment.create({
      data: { userId: user.id, purpose: "TOPUP", amount },
    });
    const order = await createOrder({
      amount,
      receipt: payment.id,
      notes: { purpose: "TOPUP", paymentId: payment.id },
    });
    await db.payment.update({ where: { id: payment.id }, data: { razorpayOrderId: order.id } });
    return {
      ok: true,
      keyId: publicKeyId(),
      orderId: order.id,
      amount,
      name: user.name,
      email: user.email,
    };
  } catch (e) {
    if (e instanceof RazorpayNotConfiguredError) {
      return { ok: false, error: "Payments are not set up yet. Please try again later." };
    }
    console.error("createTopup failed", e);
    return { ok: false, error: "Could not start the payment. Please try again." };
  }
}

const ConfirmSchema = z.object({
  razorpay_order_id: z.string().min(1).max(64),
  razorpay_payment_id: z.string().min(1).max(64),
  razorpay_signature: z.string().regex(/^[0-9a-f]{64}$/),
});

export type ConfirmTopupResult =
  | { ok: true; status: "credited" | "pending" }
  | { ok: false; error: string };

export async function confirmTopup(input: unknown): Promise<ConfirmTopupResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Please log in again" };

  const parsed = ConfirmSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid payment response" };
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  try {
    if (!verifyCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
      return { ok: false, error: "Payment could not be verified" };
    }
    const own = await db.payment.findFirst({
      where: { razorpayOrderId: razorpay_order_id, userId: user.id },
      select: { id: true },
    });
    if (!own) return { ok: false, error: "Payment not found" };

    // Ask Razorpay for the real state instead of trusting the browser.
    const rp = await fetchPayment(razorpay_payment_id);
    if (rp.order_id !== razorpay_order_id) return { ok: false, error: "Payment could not be verified" };
    if (rp.status !== "captured") {
      // Not captured yet; the webhook will credit it when it is.
      return { ok: true, status: "pending" };
    }
    const result = await creditCapturedTopup(rp);
    if (result === "mismatch" || result === "unknown_order") {
      return { ok: false, error: "Payment could not be verified" };
    }
    revalidatePath("/dashboard", "layout");
    return { ok: true, status: "credited" };
  } catch (e) {
    console.error("confirmTopup failed", e);
    // The webhook is the fallback, so the money is not lost.
    return { ok: true, status: "pending" };
  }
}
