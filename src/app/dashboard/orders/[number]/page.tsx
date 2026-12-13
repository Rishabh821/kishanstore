import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusBadge } from "@/components/StatusBadge";
import { requireUser } from "@/lib/dal";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { formatINR } from "@/lib/money";
import { parseServiceFields } from "@/lib/service-fields";

export const metadata = { title: "Order" };

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  const user = await requireUser();
  const number = Number((await params).number);
  if (!Number.isSafeInteger(number) || number <= 0 || number > 2_000_000_000) notFound();

  // Scoped to the logged-in user, so another customer's order number is a 404.
  const order = await db.order.findFirst({
    where: { number, userId: user.id },
    include: { service: { select: { name: true, fields: true, deliveryTime: true } } },
  });
  if (!order) notFound();

  const inputs = (order.inputs ?? {}) as Record<string, string>;
  const fields = parseServiceFields(order.service.fields);

  const steps = [
    { label: "Order placed", at: order.createdAt, done: true },
    {
      label: "Processing",
      at: null,
      done: order.status === "PROCESSING" || order.status === "COMPLETED",
    },
    order.status === "REJECTED"
      ? { label: "Rejected and refunded", at: order.updatedAt, done: true }
      : { label: "Completed", at: order.completedAt, done: order.status === "COMPLETED" },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/dashboard/orders" className="text-sm text-indigo-700 hover:underline">
        ← Orders
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Order #{order.number}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="mt-1 text-slate-600">
        {order.service.name} · {formatINR(order.price)}
      </p>

      {order.status === "COMPLETED" && order.result && (
        <div className="mt-6 rounded-xl border border-green-200 bg-green-50 p-5">
          <p className="text-sm font-medium text-green-800">Your delivery</p>
          <p data-testid="result" className="mt-1 whitespace-pre-wrap break-all font-mono text-sm">
            {order.result}
          </p>
        </div>
      )}
      {order.status === "REJECTED" && (
        <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          <p className="font-medium">This order was rejected and {formatINR(order.price)} was refunded to your wallet.</p>
          {order.rejectReason && <p className="mt-1">Reason: {order.rejectReason}</p>}
        </div>
      )}
      {(order.status === "PENDING" || order.status === "PROCESSING") && order.service.deliveryTime && (
        <p className="mt-6 text-sm text-slate-600">Expected delivery: {order.service.deliveryTime}</p>
      )}

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Progress</h2>
        <ol className="mt-3 space-y-3">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span
                className={`h-3 w-3 rounded-full ${s.done ? "bg-indigo-600" : "border border-slate-300 bg-white"}`}
              />
              <span className={s.done ? "font-medium" : "text-slate-500"}>{s.label}</span>
              {s.done && s.at && <span className="text-slate-500">{formatDateTime(s.at)}</span>}
            </li>
          ))}
        </ol>
      </div>

      {fields.length > 0 && (
        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Details you entered</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {fields.map((f) => (
              <div key={f.key} className="flex gap-3">
                <dt className="w-32 shrink-0 text-slate-500">{f.label}</dt>
                <dd className="break-all">{inputs[f.key] ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
