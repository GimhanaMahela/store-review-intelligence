"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { buttonClass } from "./ui";

export function AuthForm({ mode, google }: { mode: "sign-in" | "sign-up"; google: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res =
      mode === "sign-up"
        ? await authClient.signUp.email({ email, password, name: String(f.get("name") || email.split("@")[0]) })
        : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (res.error) {
      setError(res.error.message ?? "Something went wrong.");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
      <Link href="/" className="text-sm text-slate-600">
        ← Review Intelligence
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">{mode === "sign-up" ? "Create your account" : "Sign in"}</h1>
      <form onSubmit={onSubmit} className="mt-6 grid gap-3">
        {mode === "sign-up" && (
          <label className="text-sm">
            Name
            <input name="name" autoComplete="name" className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5" />
          </label>
        )}
        <label className="text-sm">
          Email
          <input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5" />
        </label>
        <label className="text-sm">
          Password
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button disabled={busy} className={buttonClass()}>
          {mode === "sign-up" ? "Create account" : "Sign in"}
        </button>
      </form>
      {google && (
        <button
          type="button"
          className={`${buttonClass("secondary")} mt-3 w-full`}
          onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/app" })}
        >
          Continue with Google
        </button>
      )}
      <p className="mt-6 text-sm text-slate-600">
        {mode === "sign-up" ? (
          <>
            Have an account? <Link href="/sign-in">Sign in</Link>
          </>
        ) : (
          <>
            New here? <Link href="/sign-up">Create an account</Link>
          </>
        )}
      </p>
    </main>
  );
}
