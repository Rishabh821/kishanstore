import Link from "next/link";
import { TopupForm } from "@/components/TopupForm";
import { requireUser } from "@/lib/dal";
import { db } from "@/lib/db";
import { getBalance } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { site } from "@/lib/site";
import { TOPUP_MAX_RUPEES, TOPUP_MIN_RUPEES } from "@/lib/wallet";

export const metadata = { title: "Wallet" };

const TYPE_LABEL = {
  CREDIT: "Top-up",
  DEBIT: "Order",
  REFUND: "Refund",
  ADJUSTMENT: "Adjustment",
} as const;

export default async function Wallet() {
  const user = await requireUser();
  const [balance, entries] = await Promise.all([
    getBalance(user.id),
    db.ledgerEntry.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Link href="/dashboard" className="text-sm text-indigo-700 hover:underline">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Wallet</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Credit balance</p>
            <p className="mt-1 text-3xl font-semibold" data-testid="balance">
              {formatINR(balance)}
            </p>
          </div>
          <TopupForm siteName={site.name} min={TOPUP_MIN_RUPEES} max={TOPUP_MAX_RUPEES} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <h2 className="border-b border-slate-200 px-5 py-4 font-semibold">Transactions</h2>
          {entries.length === 0 ? (
            <p className="px-5 py-8 text-sm text-slate-500">
              No transactions yet. Add credits to get started.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-5 py-3 font-medium">Type</th>
                    <th className="px-5 py-3 font-medium">Note</th>
                    <th className="px-5 py-3 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((e) => (
                    <tr key={e.id} className="border-t border-slate-100">
                      <td className="whitespace-nowrap px-5 py-3">
                        {e.createdAt.toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                          timeZone: "Asia/Kolkata",
                        })}
                      </td>
                      <td className="px-5 py-3">{TYPE_LABEL[e.type]}</td>
                      <td className="px-5 py-3 text-slate-600">{e.note}</td>
                      <td
                        className={`whitespace-nowrap px-5 py-3 text-right font-medium ${
                          e.amount < 0 ? "text-red-600" : "text-green-700"
                        }`}
                      >
                        {e.amount > 0 ? "+" : "−"}
                        {formatINR(Math.abs(e.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
