"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FlaskConical, Trash2 } from "lucide-react";
import { buttonClass } from "./ui";

function SampleDataButton({ method }: { method: "POST" | "DELETE" }) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const load = method === "POST";
  const busy = sending || refreshing;

  async function run() {
    setSending(true);
    setError(null);
    const res = await fetch("/api/sample-data", { method }).catch(() => null);
    if (!res?.ok) {
      setError((await res?.json().catch(() => null))?.error ?? "That did not work. Try again.");
    } else {
      startTransition(() => router.refresh());
    }
    setSending(false);
  }

  const Icon = load ? FlaskConical : Trash2;
  return (
    <span className="inline-flex flex-col items-center gap-2">
      <button type="button" disabled={busy} onClick={run} className={buttonClass(load ? "secondary" : "danger")}>
        <Icon className="size-4" aria-hidden />
        {load ? (busy ? "Loading sample data…" : "Load sample data") : busy ? "Removing…" : "Remove sample data"}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}

export const LoadSampleData = () => <SampleDataButton method="POST" />;
export const RemoveSampleData = () => <SampleDataButton method="DELETE" />;
