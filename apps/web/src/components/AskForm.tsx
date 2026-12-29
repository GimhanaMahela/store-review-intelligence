"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, Card } from "./ui";

export function AskForm({ products }: { products: { id: string; name: string }[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setBusy(true);
    setError(null);
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: f.get("question"), productId: f.get("productId") || undefined }),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.error ?? "Could not answer the question.");
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="text-sm sm:col-span-2">
          Your question
          <input
            name="question"
            required
            minLength={3}
            maxLength={300}
            placeholder="Why are customers returning the T-shirt?"
            className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2"
          />
        </label>
        <label className="text-sm">
          Product (optional)
          <select name="productId" className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-2">
            <option value="">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button disabled={busy} className={buttonClass()}>
            {busy ? "Reading reviews…" : "Ask"}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </Card>
  );
}
