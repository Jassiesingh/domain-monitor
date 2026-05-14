"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import {
  clearStoredToken,
  fetchUserProfile,
  getStoredToken,
  loginUser,
  setStoredToken,
} from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();

  useEffect(() => {
    const token = getStoredToken();

    if (!token) {
      return;
    }

    fetchUserProfile()
      .then(() => {
        router.replace("/");
      })
      .catch(() => {
        clearStoredToken();
      });
  }, [router]);

  const handleLogin = async ({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) => {
    const result = await loginUser(email, password);
    setStoredToken(result.token);
    router.push("/");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10 text-slate-900 dark:bg-[#0e0e0e] dark:text-white">
      <AuthForm
        title="Welcome back"
        description="Log in to manage your monitors and review their latest status checks."
        submitLabel="Login"
        footerText="Need an account?"
        footerLinkLabel="Register"
        footerHref="/register"
        onSubmit={handleLogin}
      />
    </main>
  );
}
