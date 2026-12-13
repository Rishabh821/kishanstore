import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

const API_BASE = process.env.RAZORPAY_API_BASE ?? "https://api.razorpay.com";

export class RazorpayNotConfiguredError extends Error {
  constructor() {
    super("Razorpay keys are not configured");
  }
}

function keys() {
  const id = process.env.RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new RazorpayNotConfiguredError();
  return { id, secret };
}

export function publicKeyId() {
  return keys().id;
}

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const { id, secret } = keys();
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Razorpay ${method} ${path} failed with status ${res.status}`);
  }
  return (await res.json()) as T;
}

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string };
export type RazorpayPayment = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method?: string;
};

export function createOrder(input: { amount: number; receipt: string; notes?: Record<string, string> }) {
  return call<RazorpayOrder>("POST", "/v1/orders", { ...input, currency: "INR" });
}

export function fetchPayment(paymentId: string) {
  return call<RazorpayPayment>("GET", `/v1/payments/${encodeURIComponent(paymentId)}`);
}

function hmacMatches(secret: string, data: string, signature: string) {
  const expected = createHmac("sha256", secret).update(data).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Signature the browser receives from Razorpay Checkout after a payment.
export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string) {
  return hmacMatches(keys().secret, `${orderId}|${paymentId}`, signature);
}

// Signature on webhook deliveries. Must be checked against the raw request body.
export function verifyWebhookSignature(rawBody: string, signature: string | null) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  return hmacMatches(secret, rawBody, signature);
}
