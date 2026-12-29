import clsx from "clsx";
import Link from "next/link";
import type { ReactNode } from "react";

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx("rounded-xl border border-slate-200 bg-white p-4 sm:p-5", className)}>{children}</section>;
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "red" | "amber" | "green" | "blue" | "violet" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    red: "bg-red-50 text-red-700 ring-red-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    blue: "bg-sky-50 text-sky-700 ring-sky-200",
    violet: "bg-violet-50 text-violet-700 ring-violet-200",
  };
  return (
    <span className={clsx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ring-transparent", tones[tone])}>
      {children}
    </span>
  );
}

export function scoreLevel(score: number) {
  return score >= 60 ? "high" : score >= 35 ? "medium" : "low";
}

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
    <span aria-label={`${rating} out of 5 stars`} className="text-amber-500 tracking-tight">
      {"★".repeat(rating)}
      <span className="text-slate-300">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

export function ButtonLink({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link
      href={href}
      className={clsx(
        "inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium no-underline",
        variant === "primary" ? "bg-indigo-600 text-white hover:bg-indigo-700" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
      )}
    >
      {children}
    </Link>
  );
}

export const buttonClass = (variant: "primary" | "secondary" | "danger" = "primary") =>
  clsx(
    "inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium disabled:opacity-50",
    variant === "primary" && "bg-indigo-600 text-white hover:bg-indigo-700",
    variant === "secondary" && "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50",
    variant === "danger" && "border border-red-300 bg-white text-red-700 hover:bg-red-50",
  );

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Card className="py-10 text-center">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-md text-sm text-slate-600">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

export const typeTone = (type: string | null) =>
  type === "praise" ? "green" : type === "sizing" || type === "wrong_description" ? "violet" : type ? "amber" : "slate";

export function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
