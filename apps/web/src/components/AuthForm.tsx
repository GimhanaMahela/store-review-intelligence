"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { CircleCheck } from "lucide-react";
import { buttonClass, inputClass, labelClass, Logo } from "./ui";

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

  const signUp = mode === "sign-up";
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <main className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link href="/" className="no-underline" aria-label="Review Intelligence home">
            <Logo />
          </Link>
          <h1 className="mt-10 text-2xl font-semibold tracking-tight">{signUp ? "Create your account" : "Sign in"}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {signUp ? "Free. Connect a store or import a CSV in the next step." : "Welcome back. Your insights are waiting."}
          </p>
          <form onSubmit={onSubmit} className="mt-8 grid gap-4">
            {signUp && (
              <label className={labelClass}>
                Name
                <input name="name" autoComplete="name" className={inputClass} />
              </label>
            )}
            <label className={labelClass}>
              Email
              <input name="email" type="email" required autoComplete="email" className={inputClass} />
            </label>
            <label className={labelClass}>
              Password
              <input
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={signUp ? "new-password" : "current-password"}
                className={inputClass}
              />
              {signUp && <span className="mt-1 block text-xs font-normal text-slate-500">At least 8 characters.</span>}
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </p>
            )}
            <button disabled={busy} className={`${buttonClass()} w-full py-2.5`}>
              {signUp ? "Create account" : "Sign in"}
            </button>
          </form>
          {google && (
            <button
              type="button"
              className={`${buttonClass("secondary")} mt-3 w-full py-2.5`}
              onClick={() => authClient.signIn.social({ provider: "google", callbackURL: "/app" })}
            >
              Continue with Google
            </button>
          )}
          <p className="mt-8 text-sm text-slate-600">
            {signUp ? (
              <>
                Have an account? <Link href="/sign-in" className="font-medium text-indigo-700">Sign in</Link>
              </>
            ) : (
              <>
                New here? <Link href="/sign-up" className="font-medium text-indigo-700">Create an account</Link>
              </>
            )}
          </p>
        </div>
      </main>
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-12 text-white lg:flex lg:flex-col lg:justify-center">
        <div aria-hidden className="absolute -top-32 -right-32 size-96 rounded-full bg-white/10 blur-3xl" />
        <div className="relative mx-auto max-w-md">
          <p className="text-sm font-medium text-indigo-200">What you get</p>
          <figure className="mt-4 rounded-2xl bg-white p-5 text-slate-900 shadow-2xl shadow-indigo-950/30">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold">Runs small</span>
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200 ring-inset">73 · high</span>
            </div>
            <p className="mt-2 text-slate-700">Customers report that the shirt runs small and feels tight across the chest.</p>
            <p className="mt-3 text-sm font-medium text-indigo-700">37 reviews from 35 customers</p>
            <blockquote className="mt-3 border-l-2 border-indigo-200 pl-3 text-sm text-slate-600">
              “Ordered my usual size and it is tight across the shoulders.”
            </blockquote>
          </figure>
          <ul className="mt-8 space-y-3 text-indigo-50">
            {["Every insight cites real reviews", "You approve, edit or reject each one", "Read-only store access, encrypted"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <CircleCheck className="size-5 text-indigo-200" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
