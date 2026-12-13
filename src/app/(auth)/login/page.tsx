import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { login } from "@/app/actions/auth";
import { getUser } from "@/lib/dal";

export const metadata = { title: "Log in" };

export default async function Page() {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className="px-4 py-16">
      <AuthForm mode="login" action={login} />
    </div>
  );
}
