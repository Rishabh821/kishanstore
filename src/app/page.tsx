import Link from "next/link";
import { site } from "@/lib/site";

export default function Home() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 text-center">
      <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Welcome to {site.name}</h1>
      <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">{site.tagline}</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/services"
          className="rounded-md bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700"
        >
          Browse services
        </Link>
        <Link
          href="/signup"
          className="rounded-md border border-slate-300 bg-white px-5 py-2.5 font-semibold hover:bg-slate-100"
        >
          Create an account
        </Link>
      </div>
    </section>
  );
}
