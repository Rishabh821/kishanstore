"use client";

import { useActionState } from "react";
import { trackOrder } from "@/app/actions/orders";
import { StatusBadge } from "./StatusBadge";

const input =
  "mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

export function TrackForm() {
  const [state, action, pending] = useActionState(trackOrder, undefined);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <form action={action} className="space-y-4">
        <label className="block text-sm font-medium">
          Order number
          <input name="number" inputMode="numeric" required className={input} />
        </label>
        <label className="block text-sm font-medium">
          Email used for the order
          <input name="email" type="email" required className={input} />
        </label>
        <button
          disabled={pending}
          className="w-full rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {pending ? "Checking…" : "Track order"}
        </button>
      </form>
      {state?.error && (
        <p role="alert" className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.order && (
        <div className="mt-4 rounded-md bg-slate-50 p-4 text-sm">
          <p className="font-medium">
            Order #{state.order.number} <StatusBadge status={state.order.status} />
          </p>
          <p className="mt-1 text-slate-600">
            {state.order.service} · placed {state.order.placed}
          </p>
          <p className="mt-1 text-slate-500">Log in to see the full details and your delivery.</p>
        </div>
      )}
    </div>
  );
}
