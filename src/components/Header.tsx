import Link from "next/link";
import { getUser } from "@/lib/dal";
import { site } from "@/lib/site";
import { logout } from "@/app/actions/auth";

export async function Header() {
  const user = await getUser();
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
        <Link href="/" className="text-lg font-bold text-indigo-700">
          {site.name}
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium text-slate-700">
          <Link href="/services" className="hover:text-indigo-700">Services</Link>
          <Link href="/track" className="hidden hover:text-indigo-700 sm:block">Track order</Link>
          {user ? (
            <>
              {user.role === "ADMIN" && (
                <Link href="/admin" className="hover:text-indigo-700">Admin</Link>
              )}
              <Link href="/dashboard" className="hover:text-indigo-700">Dashboard</Link>
              <form action={logout}>
                <button className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-100">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hover:text-indigo-700">Log in</Link>
              <Link
                href="/signup"
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
