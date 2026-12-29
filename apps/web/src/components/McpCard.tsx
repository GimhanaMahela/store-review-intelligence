"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Bot, KeyRound } from "lucide-react";
import { buttonClass, Card, CardHeader, formatDate } from "./ui";

type Active = { token_hint: string; created_at: string; last_used_at: string | null } | null;

export function McpCard({ active, mcpUrl }: { active: Active; mcpUrl: string }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    const res = await fetch("/api/mcp-token", { method: "POST" });
    setBusy(false);
    if (res.ok) setToken((await res.json()).token);
    router.refresh();
  }

  async function revoke() {
    setBusy(true);
    await fetch("/api/mcp-token", { method: "DELETE" });
    setBusy(false);
    setToken(null);
    router.refresh();
  }

  const command = `claude mcp add --transport http store-reviews ${mcpUrl} --header "Authorization: Bearer ${token ?? "<token>"}"`;

  return (
    <Card>
      <CardHeader
        icon={<Bot className="size-4" />}
        title="Connect Claude or Cursor (MCP)"
        description="Let an AI assistant read your top problems, search reviews and open evidence. Read-only. One token per workspace; revoke it any time."
      />
      {token ? (
        <div className="mt-4 space-y-2 text-sm">
          <p className="font-medium text-amber-800">Copy this token now. It is shown only once.</p>
          <code className="block rounded-lg bg-slate-900 p-3 text-xs break-all text-emerald-300">{token}</code>
          <p className="text-slate-600">Claude Code:</p>
          <code className="block rounded-lg bg-slate-100 p-3 text-xs break-all text-slate-800">{command}</code>
          <p className="text-slate-600">
            Other clients: server URL <code>{mcpUrl}</code>, header <code>Authorization: Bearer &lt;token&gt;</code>.
          </p>
        </div>
      ) : active ? (
        <p className="mt-4 flex flex-wrap items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          <KeyRound className="size-4" aria-hidden /> Active token ending in <code>…{active.token_hint}</code>, created {formatDate(active.created_at)}
          {active.last_used_at ? `, last used ${formatDate(active.last_used_at)}` : ", not used yet"}.
        </p>
      ) : (
        <p className="mt-4 text-sm text-slate-600">No token yet.</p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button disabled={busy} className={buttonClass(active ? "secondary" : "primary")} onClick={create}>
          {active ? "Replace token" : "Create token"}
        </button>
        {active && (
          <button disabled={busy} className={buttonClass("danger")} onClick={revoke}>
            Revoke
          </button>
        )}
      </div>
    </Card>
  );
}
