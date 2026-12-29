import Link from "next/link";
import type { ReactNode } from "react";
import type { Scope } from "@/lib/session";
import { SignOutButton } from "./SignOutButton";

export function AppShell({ scope, children }: { scope: Scope; children: ReactNode }) {
  const demo = scope.base === "/demo";
  const links = [
    { href: scope.base, label: "Dashboard" },
    { href: `${scope.base}/reviews`, label: "Reviews" },
    { href: `${scope.base}/ask`, label: "Ask" },
    ...(demo ? [] : [{ href: "/app/connect", label: "Store" }]),
  ];
  return (
    <div className="min-h-screen">
      {demo && (
        <div role="note" className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          <strong>Sample data.</strong> This store and its reviews are made up for the demo. Read-only, no sign-in needed.{" "}
          <Link href="/sign-up" className="font-medium underline">
            Connect your own store
          </Link>
        </div>
      )}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="font-semibold no-underline">
            Review Intelligence
          </Link>
          <nav className="flex gap-4 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="text-slate-600 no-underline hover:text-slate-900">
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-slate-500">
            <span className="hidden truncate sm:inline">{scope.workspaceName}</span>
            {!demo && <SignOutButton />}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
