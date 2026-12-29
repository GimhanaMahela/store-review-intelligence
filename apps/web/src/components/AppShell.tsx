import { Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Scope } from "@/lib/session";
import { NavLinks } from "./NavLinks";
import { SignOutButton } from "./SignOutButton";
import { Logo } from "./ui";

export function AppShell({ scope, children }: { scope: Scope; children: ReactNode }) {
  const demo = scope.base === "/demo";
  const links = [
    { href: scope.base, label: "Dashboard", icon: "dashboard" as const, exact: true },
    { href: `${scope.base}/reviews`, label: "Reviews", icon: "reviews" as const },
    { href: `${scope.base}/ask`, label: "Ask", icon: "ask" as const },
    ...(demo ? [] : [{ href: "/app/connect", label: "Store", icon: "store" as const }]),
  ];
  return (
    <div className="min-h-screen">
      {demo && (
        <div role="note" className="bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-center text-sm text-indigo-50">
          <Sparkles className="mr-1.5 inline size-4 align-[-3px]" aria-hidden />
          <strong className="text-white">Sample data.</strong> This store and its reviews are made up for the demo. Read-only, no sign-in needed.{" "}
          <Link href="/sign-up" className="font-semibold text-white underline">
            Connect your own store
          </Link>
        </div>
      )}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/" className="no-underline">
            <Logo />
          </Link>
          <div className="order-last w-full sm:order-none sm:w-auto">
            <NavLinks links={links} />
          </div>
          <div className="ml-auto flex items-center gap-3 text-sm text-slate-500">
            <span className="hidden max-w-56 truncate rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 md:inline">
              {scope.workspaceName}
            </span>
            {!demo && <SignOutButton />}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
