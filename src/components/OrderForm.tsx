"use client";

import { useActionState } from "react";
import { placeOrderAction } from "@/app/actions/orders";
import type { ServiceField } from "@/lib/service-fields";

export function OrderForm({
  serviceId,
  fields,
  priceLabel,
}: {
  serviceId: string;
  fields: ServiceField[];
  priceLabel: string;
}) {
  const [state, action, pending] = useActionState(placeOrderAction.bind(null, serviceId), undefined);

  return (
    <form action={action} className="mt-4 space-y-4">
      {fields.map((f) => (
        <label key={f.key} className="block text-sm font-medium">
          {f.label}
          {!f.required && <span className="font-normal text-slate-500"> (optional)</span>}
          <input
            name={f.key}
            type={f.type === "email" ? "email" : "text"}
            inputMode={f.type === "imei" ? "numeric" : undefined}
            maxLength={f.type === "imei" ? 15 : 200}
            required={f.required}
            defaultValue={state?.values?.[f.key]}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
          {state?.fieldErrors?.[f.key] && (
            <span className="mt-1 block text-xs font-normal text-red-600">
              {state.fieldErrors[f.key]}
            </span>
          )}
        </label>
      ))}
      {state?.error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {pending ? "Placing order…" : `Order for ${priceLabel}`}
      </button>
    </form>
  );
}
