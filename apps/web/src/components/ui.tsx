import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card sm:p-6", className)}>
      {children}
    </section>
  );
}

/** Card title row: heading, optional description and a right-aligned slot. */
export function CardHeader({ title, description, icon, aside }: { title: ReactNode; description?: ReactNode; icon?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">{icon}</span>}
        <div className="min-w-0">
          <h2 className="font-semibold text-slate-900">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {aside}
    </div>
  );
}

export function PageHeader({ title, description, actions, back, media }: { media?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="space-y-2">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1 text-sm text-slate-500 no-underline hover:text-slate-900">
          <span aria-hidden>←</span> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          {media}
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
            {description && <div className="mt-1 text-sm text-slate-600">{description}</div>}
          </div>
        </div>
        {actions}
      </div>
    </div>
  );
}

type Tone = "slate" | "red" | "amber" | "green" | "blue" | "violet";

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
    red: "bg-red-50 text-red-700 ring-red-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    blue: "bg-sky-50 text-sky-700 ring-sky-200",
    violet: "bg-violet-50 text-violet-700 ring-violet-200",
  };
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", tones[tone])}>
      {children}
    </span>
  );
}

export function scoreLevel(score: number) {
  return score >= 60 ? "high" : score >= 35 ? "medium" : "low";
}

export const scoreColor = (score: number) =>
  scoreLevel(score) === "high" ? "bg-red-500" : scoreLevel(score) === "medium" ? "bg-amber-400" : "bg-slate-300";

export function ScoreBadge({ score }: { score: number }) {
  const level = scoreLevel(score);
  const tone = level === "high" ? "red" : level === "medium" ? "amber" : "slate";
  return (
    <Badge tone={tone}>
      {score} · {level}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: string | null }) {
  if (!status) return null;
  const tone = status === "approved" ? "green" : status === "fixed" ? "blue" : status === "rejected" ? "slate" : "violet";
  const label = status === "draft" ? "Draft · not reviewed" : status[0].toUpperCase() + status.slice(1);
  return <Badge tone={tone}>{label}</Badge>;
}

export function Stars({ rating }: { rating: number }) {
  return (
    <span aria-label={`${rating} out of 5 stars`} className="tracking-tight text-amber-400">
      {"★".repeat(rating)}
      <span className="text-slate-200">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

type Variant = "primary" | "secondary" | "danger" | "ghost";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors no-underline disabled:pointer-events-none disabled:opacity-50";
const variants: Record<Variant, string> = {
  primary: "bg-indigo-600 text-white shadow-sm hover:bg-indigo-500 active:bg-indigo-700",
  secondary: "border border-slate-300 bg-white text-slate-800 shadow-sm hover:bg-slate-50",
  danger: "border border-red-200 bg-white text-red-700 hover:bg-red-50",
  ghost: "text-slate-700 hover:bg-slate-100",
};

export const buttonClass = (variant: Variant = "primary") => clsx(base, variants[variant]);

export function ButtonLink({ href, children, variant = "primary", className }: { href: string; children: ReactNode; variant?: Variant; className?: string }) {
  return (
    <Link href={href} className={clsx(buttonClass(variant), className)}>
      {children}
    </Link>
  );
}

export const inputClass =
  "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";

export const labelClass = "block text-sm font-medium text-slate-700";

export function Alert({ tone = "red", children, role }: { tone?: "red" | "amber" | "green" | "blue" | "violet"; children: ReactNode; role?: string }) {
  const tones = {
    red: "border-red-200 bg-red-50 text-red-800",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    blue: "border-sky-200 bg-sky-50 text-sky-900",
    violet: "border-violet-200 bg-violet-50 text-violet-900",
  };
  return (
    <div role={role} className={clsx("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <Card className="py-12 text-center">
      {icon && <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">{icon}</div>}
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-slate-600">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </Card>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 font-semibold tracking-tight text-slate-900", className)}>
      <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm" aria-hidden>
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 5h16v10H9l-5 4z" />
          <path d="M9 10l2 2 4-4" />
        </svg>
      </span>
      Review Intelligence
    </span>
  );
}

export const typeTone = (type: string | null) =>
  type === "praise" ? "green" : type === "sizing" || type === "wrong_description" ? "violet" : type ? "amber" : "slate";

export function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
