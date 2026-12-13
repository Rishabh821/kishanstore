import Link from "next/link";
import { adminCompleteOrder, adminRejectOrder, adminStartOrder } from "@/app/actions/orders";
import { StatusBadge } from "@/components/StatusBadge";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Order queue" };

const input =
  "w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm outline-none focus:border-indigo-500";

export default async function AdminOrders() {
  await requireAdmin();
  const orders = await db.order.findMany({
    where: { status: { in: ["PENDING", "PROCESSING"] } },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: {
      service: { select: { name: true } },
      user: { select: { email: true } },
    },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/admin" className="text-sm text-indigo-700 hover:underline">
        ← Admin
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Order queue</h1>
      {orders.length === 0 && <p className="mt-6 text-sm text-slate-500">No open orders.</p>}
      <div className="mt-6 space-y-4">
        {orders.map((o) => (
          <div
            key={o.id}
            data-order={o.number}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-semibold">#{o.number}</p>
              <StatusBadge status={o.status} />
              <p className="text-sm text-slate-600">
                {o.service.name} · {formatINR(o.price)} · {o.user.email} · {formatDateTime(o.createdAt)}
              </p>
            </div>
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              {Object.entries((o.inputs ?? {}) as Record<string, string>).map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <dt className="text-slate-500">{k}:</dt>
                  <dd className="break-all font-mono">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 grid gap-3 lg:grid-cols-[auto_1fr_1fr]">
              {o.status === "PENDING" ? (
                <form action={adminStartOrder}>
                  <input type="hidden" name="orderId" value={o.id} />
                  <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100">
                    Mark processing
                  </button>
                </form>
              ) : (
                <span />
              )}
              <form action={adminCompleteOrder} className="flex gap-2">
                <input type="hidden" name="orderId" value={o.id} />
                <input name="result" required placeholder="Result to deliver (code, key, note)" aria-label="Result" className={input} />
                <button className="shrink-0 rounded-md bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700">
                  Complete
                </button>
              </form>
              <form action={adminRejectOrder} className="flex gap-2">
                <input type="hidden" name="orderId" value={o.id} />
                <input name="reason" required placeholder="Reason for rejecting" aria-label="Reason" className={input} />
                <button className="shrink-0 rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700">
                  Reject and refund
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
