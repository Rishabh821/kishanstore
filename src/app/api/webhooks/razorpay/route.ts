import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/razorpay";
import { creditCapturedTopup, markTopupFailed } from "@/lib/wallet";

type PaymentEntity = {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  method?: string;
};

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyWebhookSignature(raw, req.headers.get("x-razorpay-signature"))) {
    return new Response("Invalid signature", { status: 400 });
  }

  let event: { event?: string; payload?: { payment?: { entity?: PaymentEntity } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  const type = event.event ?? "unknown";
  const eventId = req.headers.get("x-razorpay-event-id");
  if (!eventId) return new Response("Missing event id", { status: 400 });

  // Record the event. A repeat delivery that was already handled is acknowledged
  // and skipped; one that failed earlier is processed again.
  let record;
  try {
    record = await db.webhookEvent.create({
      data: { eventId, type, payload: event as Prisma.InputJsonValue },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      record = await db.webhookEvent.findUnique({ where: { eventId } });
      if (record?.processedAt) return new Response("Already processed");
    } else {
      throw e;
    }
  }

  try {
    const payment = event.payload?.payment?.entity;
    if (payment) {
      if (type === "payment.captured") {
        const result = await creditCapturedTopup(payment);
        if (result === "mismatch") {
          // Retrying will not fix this, so record it for an admin and acknowledge.
          console.error("Razorpay webhook amount mismatch", eventId, payment.id);
          await db.webhookEvent.update({
            where: { eventId },
            data: { error: `Amount mismatch for ${payment.id}` },
          });
          return new Response("Recorded");
        }
      } else if (type === "payment.failed") {
        await markTopupFailed(payment.order_id);
      }
    }
    await db.webhookEvent.update({
      where: { eventId },
      data: { processedAt: new Date(), error: null },
    });
    return new Response("OK");
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    console.error("Razorpay webhook failed", eventId, message);
    await db.webhookEvent.update({ where: { eventId }, data: { error: message } }).catch(() => {});
    // A 5xx makes Razorpay retry the delivery later.
    return new Response("Processing failed", { status: 500 });
  }
}
