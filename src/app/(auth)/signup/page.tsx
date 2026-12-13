import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { signup } from "@/app/actions/auth";
import { getUser } from "@/lib/dal";

export const metadata = { title: "Sign up" };

export default async function Page() {
  if (await getUser()) redirect("/dashboard");
  return (
    <div className="px-4 py-16">
      <AuthForm mode="signup" action={signup} />
    </div>
  );
}
