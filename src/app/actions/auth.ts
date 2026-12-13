"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";

export type FormState =
  | {
      errors?: Record<string, string[]>;
      message?: string;
      // Echoed back so the form keeps what the user typed (never the password).
      values?: { name?: string; email?: string };
    }
  | undefined;

const SignupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z
    .string()
    .min(8, "Use at least 8 characters")
    .max(72, "Use at most 72 characters")
    .regex(/[a-zA-Z]/, "Include a letter")
    .regex(/[0-9]/, "Include a number"),
});

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password").max(72),
});

// Compared against when the email is unknown, so both cases take similar time.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

function echo(formData: FormData) {
  const str = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v.slice(0, 200) : undefined;
  };
  return { name: str("name"), email: str("email") };
}

export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = echo(formData);
  const parsed = SignupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors, values };
  const { name, email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return { errors: { email: ["An account with this email already exists"] }, values };

  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await db.user.create({
      data: { name, email, passwordHash },
      select: { id: true, role: true },
    });
  } catch {
    return { message: "Could not create the account. Please try again.", values };
  }

  await createSession({ userId: user.id, role: user.role });
  redirect("/dashboard");
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = echo(formData);
  const parsed = LoginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: parsed.error.flatten().fieldErrors, values };
  const { email, password } = parsed.data;

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, role: true, passwordHash: true, blocked: true },
  });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) return { message: "Wrong email or password", values };
  if (user.blocked) return { message: "This account is blocked. Contact support.", values };

  await createSession({ userId: user.id, role: user.role });
  redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
