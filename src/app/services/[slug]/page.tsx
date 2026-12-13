import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderForm } from "@/components/OrderForm";
import { getUser } from "@/lib/dal";
import { db } from "@/lib/db";
import { DELIVERY_LABEL } from "@/lib/format";
import { getBalance } from "@/lib/ledger";
import { formatINR } from "@/lib/money";
import { parseServiceFields } from "@/lib/service-fields";

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getUser();
  const service = await db.service.findFirst({
    where: { slug, active: true, category: { active: true } },
    include: { category: { select: { name: true } } },
  });
  if (!service) notFound();

  const price =
    user?.role === "RESELLER" && service.resellerPrice != null ? service.resellerPrice : service.price;
  const balance = user ? await getBalance(user.id) : 0;
  const inStock =
    service.deliveryType !== "LICENSE_KEY" ||
    (await db.licenseKey.count({ where: { serviceId: service.id, orderId: null } })) > 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/services" className="text-sm text-indigo-700 hover:underline">
        ← All services
      </Link>
      <p className="mt-4 text-sm text-slate-500">{service.category.name}</p>
      <h1 className="text-2xl font-semibold">{service.name}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {DELIVERY_LABEL[service.deliveryType]} delivery
        {service.deliveryTime ? ` · ${service.deliveryTime}` : ""}
      </p>
      {service.description && (
        <p className="mt-4 whitespace-pre-line text-slate-700">{service.description}</p>
      )}

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-2xl font-semibold text-indigo-700">{formatINR(price)}</p>
        {!inStock ? (
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Out of stock right now. Please check back soon.
          </p>
        ) : !user ? (
          <p className="mt-3 text-sm text-slate-600">
            <Link href="/login" className="font-medium text-indigo-700 hover:underline">
              Log in
            </Link>{" "}
            to order this service.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-500">
              Your balance: {formatINR(balance)}
              {balance < price && (
                <>
                  {" · "}
                  <Link href="/dashboard/wallet" className="font-medium text-indigo-700 hover:underline">
                    Add credits
                  </Link>
                </>
              )}
            </p>
            <OrderForm
              serviceId={service.id}
              fields={parseServiceFields(service.fields)}
              priceLabel={formatINR(price)}
            />
          </>
        )}
      </div>
    </div>
  );
}
