import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = { title: "Sign in — Human Potential" };
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <Suspense fallback={<main className="auth-page"/>}><LoginContent searchParams={searchParams}/></Suspense>;
}

async function LoginContent({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const query = await searchParams;
  return <LoginForm configured={Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)} error={query.error === "auth" ? "auth" : undefined}/>;
}
