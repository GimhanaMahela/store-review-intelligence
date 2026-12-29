"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, RefreshCw, Sparkles, Unplug } from "lucide-react";
import { buttonClass, Card, CardHeader, inputClass, labelClass } from "./ui";

export function ConnectForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/stores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form)),
    });
    setBusy(false);
    if (!res.ok) {
      setError((await res.json().catch(() => null))?.error ?? "Could not connect the store.");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        icon={<KeyRound className="size-4" />}
        title="Connect a WooCommerce store"
        description={
          <>
            In WordPress go to <em>WooCommerce → Settings → Advanced → REST API</em>, add a key with <strong>Read</strong>{" "}
            permission and paste it here. We test it before saving and store it encrypted.
          </>
        }
      />
      <form onSubmit={onSubmit} className="mt-5 grid gap-4">
        <label className={labelClass}>
          Store URL
          <input name="url" type="url" required placeholder="https://yourstore.com" className={inputClass} />
        </label>
        <label className={labelClass}>
          Consumer key
          <input name="key" required autoComplete="off" data-1p-ignore data-lpignore="true" spellCheck={false} placeholder="ck_…" className={`${inputClass} font-mono`} />
        </label>
        <label className={labelClass}>
          Consumer secret
          <input name="secret" type="password" required autoComplete="new-password" data-1p-ignore data-lpignore="true" placeholder="cs_…" className={`${inputClass} font-mono`} />
        </label>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}
        <div>
          <button disabled={busy} className={buttonClass()}>
            {busy ? "Testing connection…" : "Test and connect"}
          </button>
        </div>
      </form>
    </Card>
  );
}

export function StoreActions({ storeId, connected, canAnalyse }: { storeId: string; connected: boolean; canAnalyse: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleteData, setDeleteData] = useState(true);

  async function post(path: string) {
    setBusy(true);
    const res = await fetch(`/api/stores/${storeId}/${path}`, { method: "POST" });
    setBusy(false);
    setMessage(res.ok ? (path === "sync" ? "Sync started." : "Analysis started.") : "Could not start.");
    router.refresh();
  }

  async function disconnect() {
    setBusy(true);
    await fetch(`/api/stores/${storeId}?deleteData=${deleteData ? "1" : "0"}`, { method: "DELETE" });
    setBusy(false);
    setConfirming(false);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {connected && (
        <button disabled={busy} className={buttonClass()} onClick={() => post("sync")}>
          <RefreshCw className="size-4" aria-hidden />
          Sync now
        </button>
      )}
      {canAnalyse && (
        <button disabled={busy} className={buttonClass("secondary")} onClick={() => post("analyze")}>
          <Sparkles className="size-4" aria-hidden />
          Analyse again
        </button>
      )}
      {confirming ? (
        <div className="flex w-full flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={deleteData} onChange={(e) => setDeleteData(e.target.checked)} />
            Also delete every imported review and result from this store
          </label>
          <button disabled={busy} className={buttonClass("danger")} onClick={disconnect}>
            Confirm disconnect
          </button>
          <button disabled={busy} className={buttonClass("secondary")} onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button disabled={busy} className={buttonClass("danger")} onClick={() => setConfirming(true)}>
          <Unplug className="size-4" aria-hidden />
          Disconnect
        </button>
      )}
      {message && <span className="text-sm text-slate-600">{message}</span>}
    </div>
  );
}
