"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmTopup, createTopup } from "@/app/actions/wallet";

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const PRESETS = [100, 500, 1000, 2000];

export function TopupForm({ siteName, min, max }: { siteName: string; min: number; max: number }) {
  const router = useRouter();
  const [amount, setAmount] = useState("500");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function pay() {
    setNotice(null);
    const rupees = Number(amount);
    if (!Number.isInteger(rupees) || rupees < min || rupees > max) {
      setNotice({ kind: "error", text: `Enter a whole amount between ₹${min} and ₹${max}` });
      return;
    }
    if (!window.Razorpay) {
      setNotice({ kind: "error", text: "Payment window could not load. Check your connection and retry." });
      return;
    }
    setBusy(true);
    const order = await createTopup(rupees);
    if (!order.ok) {
      setNotice({ kind: "error", text: order.error });
      setBusy(false);
      return;
    }

    new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: "INR",
      name: siteName,
      description: "Wallet top-up",
      prefill: { name: order.name, email: order.email },
      handler: async (response: RazorpayResponse) => {
        const result = await confirmTopup(response);
        if (!result.ok) {
          setNotice({ kind: "error", text: result.error });
        } else if (result.status === "credited") {
          setNotice({ kind: "ok", text: `₹${rupees} added to your wallet.` });
        } else {
          setNotice({
            kind: "ok",
            text: "Payment received. Your credits will appear within a few minutes.",
          });
        }
        setBusy(false);
        router.refresh();
      },
      modal: { ondismiss: () => setBusy(false) },
    }).open();
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <h2 className="font-semibold">Add credits</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setAmount(String(p))}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${
              amount === String(p)
                ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                : "border-slate-300 hover:bg-slate-100"
            }`}
          >
            ₹{p}
          </button>
        ))}
      </div>
      <label className="mt-4 block text-sm font-medium">
        Amount (₹)
        <input
          name="amount"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
        />
      </label>
      {notice && (
        <p
          role={notice.kind === "error" ? "alert" : "status"}
          className={`mt-3 rounded-md px-3 py-2 text-sm ${
            notice.kind === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"
          }`}
        >
          {notice.text}
        </p>
      )}
      <button
        type="button"
        onClick={pay}
        disabled={busy}
        className="mt-4 w-full rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {busy ? "Please wait…" : "Pay with Razorpay"}
      </button>
      <p className="mt-2 text-xs text-slate-500">UPI, cards, netbanking and wallets accepted.</p>
    </div>
  );
}
