import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { db } from "@/lib/db";
import { getBalance } from "@/lib/ledger";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser();
  const [balance, orderCount, subscription] = await Promise.all([
    getBalance(user.id),
    db.order.count({ where: { userId: user.id } }),
    db.subscription.findFirst({
      where: { userId: user.id, status: "ACTIVE" },
      include: { plan: { select: { name: true } } },
    }),
  ]);

  const cards = [
    { label: "Credit balance", value: formatINR(balance) },
    { label: "Orders", value: String(orderCount) },
    { label: "Plan", value: subscription?.plan.name ?? "Free" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-semibold">Hello, {user.name}</h1>
      <p className="mt-1 text-sm text-slate-600">{user.email}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold">{c.value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6">
        <Link
          href="/dashboard/wallet"
          className="inline-block rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Add credits
        </Link>
      </div>
    </div>
  );
}
