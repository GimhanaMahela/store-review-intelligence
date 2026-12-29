"use client";

import clsx from "clsx";
import { LayoutDashboard, MessageSquareText, MessagesSquare, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS = { dashboard: LayoutDashboard, reviews: MessageSquareText, ask: MessagesSquare, store: Store };

export function NavLinks({ links }: { links: { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="-mx-1 flex gap-1 overflow-x-auto text-sm">
      {links.map((l) => {
        const active = l.exact ? path === l.href : path === l.href || path.startsWith(`${l.href}/`);
        const Icon = ICONS[l.icon];
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium whitespace-nowrap no-underline transition-colors",
              active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
