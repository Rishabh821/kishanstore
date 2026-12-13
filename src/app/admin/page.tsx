import Link from "next/link";
import { requireAdmin } from "@/lib/dal";
import { db } from "@/lib/db";

export const metadata = { title: "Admin" };

export default async function Admin() {
  await requireAdmin();
  const [users, pendingOrders, services] = await Promise.all([
    db.user.count(),
    db.order.count({ where: { status: "PENDING" } }),
    db.service.count(),
  ]);

  const cards = [
    { label: "Users", value: users },
    { label: "Pending orders", value: pendingOrders },
    { label: "Services", value: services },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold">{c.value}</p>
          </div>
        ))}
      </div>
      <Link
        href="/admin/orders"
        className="mt-6 inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Open order queue
      </Link>
    </div>
  );
}
