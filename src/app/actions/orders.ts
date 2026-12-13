"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser, requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { completeOrder, placeOrder, rejectOrder, startOrder } from "@/lib/orders";

export type OrderFormState =
  | { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> }
  | undefined;

export async function placeOrderAction(
  serviceId: string,
  _prev: OrderFormState,
  formData: FormData,
): Promise<OrderFormState> {
  const user = await getUser();
  if (!user) redirect("/login");

  const raw: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string") raw[k] = v.slice(0, 300);

  const result = await placeOrder(user, serviceId, raw);
  if (!result.ok) return { error: result.error, fieldErrors: result.fieldErrors, values: raw };

  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/orders/${result.number}`);
}

// ---------- Admin ----------

const Id = z.string().min(1).max(40);

export async function adminStartOrder(formData: FormData) {
  const admin = await requireAdmin();
  const id = Id.safeParse(formData.get("orderId"));
  if (id.success) await startOrder(id.data, admin.id);
  revalidatePath("/admin/orders");
}

export async function adminCompleteOrder(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({ orderId: Id, result: z.string().trim().min(1).max(2000) })
    .safeParse(Object.fromEntries(formData));
  if (parsed.success) await completeOrder(parsed.data.orderId, parsed.data.result, admin.id);
  revalidatePath("/admin/orders");
}

export async function adminRejectOrder(formData: FormData) {
  const admin = await requireAdmin();
  const parsed = z
    .object({ orderId: Id, reason: z.string().trim().min(1).max(500) })
    .safeParse(Object.fromEntries(formData));
  if (parsed.success) await rejectOrder(parsed.data.orderId, parsed.data.reason, admin.id);
  revalidatePath("/admin/orders");
}

// ---------- Public order tracking ----------

export type TrackState =
  | { error?: string; order?: { number: number; service: string; status: string; placed: string } }
  | undefined;

export async function trackOrder(_prev: TrackState, formData: FormData): Promise<TrackState> {
  const parsed = z
    .object({
      number: z.coerce.number().int().positive().max(2_000_000_000),
      email: z.string().trim().toLowerCase().email(),
    })
    .safeParse(Object.fromEntries(formData));
  // Same message for every miss, so this cannot be used to probe for orders or emails.
  const miss = { error: "No order found for that number and email." };
  if (!parsed.success) return miss;

  const order = await db.order.findFirst({
    where: { number: parsed.data.number, user: { email: parsed.data.email } },
    select: { number: true, status: true, createdAt: true, service: { select: { name: true } } },
  });
  if (!order) return miss;
  return {
    order: {
      number: order.number,
      service: order.service.name,
      status: order.status,
      placed: order.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }),
    },
  };
}
