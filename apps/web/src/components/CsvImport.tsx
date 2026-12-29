"use client";

import Papa from "papaparse";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, Card } from "./ui";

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
      <h2 className="font-semibold">Or import reviews from a CSV</h2>
      <p className="mt-1 text-sm text-slate-600">
        Up to 1,000 rows with columns <code>text</code>, <code>date</code> (2026-12-01), <code>rating</code> (1–5) and{" "}
        <code>product</code>. An optional <code>email</code> column is hashed, never stored. You see row errors before
        anything is saved.{" "}
        <a href="/sample-reviews.csv" download className="text-indigo-700 underline">
          Download an example CSV
        </a>
      </p>
      <label className="mt-3 block text-sm">
        CSV file
        <input type="file" accept=".csv,text/csv" onChange={(e) => onFile(e.target.files?.[0])} className="mt-1 block w-full text-sm" />
      </label>
      {summary?.error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {summary.error}
        </p>
      )}
      {summary && !summary.error && (
        <div className="mt-3 space-y-2 text-sm">
          {summary.missingColumns?.length ? (
            <p className="text-red-700">Missing columns: {summary.missingColumns.join(", ")}.</p>
          ) : done ? (
            <p className="text-emerald-700">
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
            <ul className="max-h-40 overflow-auto rounded-md bg-red-50 p-2 text-xs text-red-800">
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
