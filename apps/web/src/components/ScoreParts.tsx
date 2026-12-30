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
    <dl className={compact ? "grid grid-cols-2 gap-3 text-xs sm:grid-cols-4" : "grid grid-cols-2 gap-4 text-sm"}>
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
            <div className={`mt-1 rounded-full bg-slate-100 ${compact ? "h-1" : "h-1.5"}`}>
              <div className={`rounded-full bg-indigo-500 ${compact ? "h-1" : "h-1.5"}`} style={{ width: `${Math.round(p.value * 100)}%` }} />
            </div>
          </div>
        );
      })}
    </dl>
  );
}
