import type { TopicRow } from "@/lib/queries";

const PARTS = [
  { key: "severity", label: "Severity", help: "How serious the reviews are" },
  { key: "reach", label: "Reach", help: "Share of the product's reviewers affected" },
  { key: "growth", label: "Growth", help: "Last 30 days compared with the 30 before" },
  { key: "sentiment", label: "Sentiment", help: "Share of the topic's reviews that are negative" },
] as const;

/** F6: every part of the score is shown beside the total. */
export function ScoreParts({ parts, compact = false }: { parts: TopicRow["score_parts"]; compact?: boolean }) {
  return (
    <dl className={compact ? "grid grid-cols-4 gap-2 text-xs" : "grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"}>
      {PARTS.map(({ key, label, help }) => {
        const p = parts?.[key];
        if (!p) return null;
        return (
          <div key={key} title={help}>
            <dt className="text-slate-500">{label}</dt>
            <dd className="font-medium tabular-nums">
              {p.points}
              <span className="text-slate-400">/{p.weight}</span>
            </dd>
            {!compact && (
              <div className="mt-1 h-1.5 rounded bg-slate-100">
                <div className="h-1.5 rounded bg-indigo-500" style={{ width: `${Math.round(p.value * 100)}%` }} />
              </div>
            )}
          </div>
        );
      })}
    </dl>
  );
}
