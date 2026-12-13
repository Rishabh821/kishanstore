import Link from "next/link";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { DELIVERY_LABEL } from "@/lib/format";
import { formatINR } from "@/lib/money";

export const metadata = { title: "Services" };

export default async function Services({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await connection();
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);

  const categories = await db.serviceCategory.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      services: {
        where: { active: true, ...(q ? { name: { contains: q, mode: "insensitive" } } : {}) },
        orderBy: { name: "asc" },
      },
    },
  });
  const shown = categories.filter((c) => c.services.length > 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Services</h1>
        <form className="flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Search services"
            aria-label="Search services"
            className="w-56 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
          <button className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100">
            Search
          </button>
        </form>
      </div>

      {shown.length === 0 && (
        <p className="mt-10 text-sm text-slate-500">
          {q ? `No services match "${q}".` : "No services are available yet."}
        </p>
      )}

      {shown.map((c) => (
        <section key={c.id} className="mt-8">
          <h2 className="text-lg font-semibold">{c.name}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.services.map((s) => (
              <Link
                key={s.id}
                href={`/services/${s.slug}`}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400"
              >
                <p className="font-medium">{s.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {DELIVERY_LABEL[s.deliveryType]}
                  {s.deliveryTime ? ` · ${s.deliveryTime}` : ""}
                </p>
                <p className="mt-3 text-lg font-semibold text-indigo-700">{formatINR(s.price)}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
