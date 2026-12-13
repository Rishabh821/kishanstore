import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { requireUser } from "@/lib/dal";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Orders" };

export default async function Orders() {
  const user = await requireUser();
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { service: { select: { name: true } } },
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/dashboard" className="text-sm text-indigo-700 hover:underline">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Orders</h1>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white shadow-sm">
        {orders.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-500">
            No orders yet.{" "}
            <Link href="/services" className="font-medium text-indigo-700 hover:underline">
              Browse services
            </Link>
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-medium">Order</th>
                  <th className="px-5 py-3 font-medium">Service</th>
                  <th className="px-5 py-3 font-medium">Date</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Price</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t border-slate-100">
                    <td className="px-5 py-3">
                      <Link
                        href={`/dashboard/orders/${o.number}`}
                        className="font-medium text-indigo-700 hover:underline"
                      >
                        #{o.number}
                      </Link>
                    </td>
                    <td className="px-5 py-3">{o.service.name}</td>
                    <td className="whitespace-nowrap px-5 py-3">{formatDateTime(o.createdAt)}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">{formatINR(o.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
