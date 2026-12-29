"use client";

import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { buttonClass, Card, CardHeader } from "./ui";

type Summary = {
  total: number; valid: number; errorCount: number; errors: { line: number; error: string }[];
  missingColumns: string[]; imported?: number; skippedDuplicates?: number; error?: string;
};

export function CsvImport() {
  const router = useRouter();
  const [records, setRecords] = useState<Record<string, string>[] | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");

  async function send(dryRun: boolean, data = records) {
    setBusy(true);
    const res = await fetch("/api/import/csv", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ records: data, dryRun }),
    });
    setBusy(false);
    const json = await res.json().catch(() => ({ error: "Could not read the answer." }));
    setSummary(json);
    if (!dryRun && res.ok) router.refresh();
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setSummary(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (result) => {
        setRecords(result.data);
        void send(true, result.data);
      },
    });
  }

  const done = summary?.imported !== undefined;
  return (
    <Card>
      <CardHeader
        icon={<FileSpreadsheet className="size-4" />}
        title="Or import reviews from a CSV"
        description={
          <>
            Up to 1,000 rows with columns <code>text</code>, <code>date</code> (2026-12-01), <code>rating</code> (1–5) and{" "}
            <code>product</code>. An optional <code>email</code> column is hashed, never stored. You see row errors before
            anything is saved.
          </>
        }
        aside={
          <a href="/sample-reviews.csv" download className={buttonClass("ghost")}>
            <Download className="size-4" aria-hidden /> Download an example CSV
          </a>
        }
      />
      <label className="mt-5 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center text-sm transition-colors hover:border-indigo-400 hover:bg-indigo-50/40">
        <Upload className="size-5 text-slate-400" aria-hidden />
        <span className="font-medium text-slate-700">CSV file</span>
        <span className="text-xs text-slate-500">{fileName || "Choose a .csv file"}</span>
        <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="sr-only" />
      </label>
      {summary?.error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {summary.error}
        </p>
      )}
      {summary && !summary.error && (
        <div className="mt-4 space-y-3 text-sm">
          {summary.missingColumns?.length ? (
            <p className="text-red-700">Missing columns: {summary.missingColumns.join(", ")}.</p>
          ) : done ? (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">
              Imported {reviews(summary.imported ?? 0)}
              {summary.skippedDuplicates ? ` (${summary.skippedDuplicates} were already imported)` : ""}. Analysis has
              started; results appear on the dashboard.
            </p>
          ) : (
            <p>
              <strong>{fileName}</strong>: {summary.valid} of {summary.total} rows are ready
              {summary.errorCount ? `, ${summary.errorCount} have errors and will be skipped` : ""}.
            </p>
          )}
          {summary.errors?.length > 0 && !done && (
            <ul className="max-h-40 space-y-0.5 overflow-auto rounded-lg bg-red-50 p-3 font-mono text-xs text-red-800">
              {summary.errors.map((e) => (
                <li key={e.line}>
                  Line {e.line}: {e.error}
                </li>
              ))}
            </ul>
          )}
          {!done && summary.valid > 0 && (
            <button disabled={busy} className={buttonClass()} onClick={() => send(false)}>
              {busy ? "Importing…" : `Import ${reviews(summary.valid)}`}
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

function reviews(n: number): string {
  return n === 1 ? "1 review" : `${n} reviews`;
}
