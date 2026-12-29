"""Labelled-review test: run the real classifier on the labelled set and report
problem-type macro F1 and sentiment accuracy.

    python -m app.eval --split dev    # use while improving prompts
    python -m app.eval --split test   # final score; publish only this one

Needs GROQ_API_KEY. Uses about 5 requests per 100 reviews from the daily budget,
counted in an in-memory budget (not the shared Postgres one).
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from sklearn.metrics import f1_score

from .classify import PROMPT_VERSION, TYPES, BatchFailed, classify_batch
from .config import get_settings
from .llm import GroqLLM

DEFAULT_DATA = Path(__file__).resolve().parents[1] / "data" / "sample_reviews.jsonl"
RESULTS = Path(__file__).resolve().parents[1] / "eval" / "results.json"


class MemoryBudget:
    def __init__(self, max_requests: int = 30) -> None:
        self.left = max_requests

    def check(self, estimated_tokens: int) -> None:
        if self.left <= 0:
            raise SystemExit("eval request budget used up")

    def record(self, tokens: int) -> None:
        self.left -= 1


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["dev", "test"], default="dev")
    ap.add_argument("--data", type=Path, default=DEFAULT_DATA)
    args = ap.parse_args()

    rows = [json.loads(line) for line in args.data.read_text().splitlines() if line.strip()]
    rows = [r for r in rows if r.get("split") == args.split]
    llm = GroqLLM(MemoryBudget(), get_settings())  # type: ignore[arg-type]
    batch_size = get_settings().batch_size
    truth_t, pred_t, truth_s, pred_s, failed = [], [], [], [], 0
    for start in range(0, len(rows), batch_size):
        chunk = rows[start:start + batch_size]
        batch = [{"ref": f"r{i + 1}", "rating": r["rating"], "text": r["text"]} for i, r in enumerate(chunk)]
        try:
            results = {c.review_id: c for c in classify_batch(llm, batch)}
        except BatchFailed:
            failed += len(chunk)
            continue
        for b, r in zip(batch, chunk, strict=True):
            c = results[b["ref"]]
            truth_t.append(r["label"]["type"])
            pred_t.append(c.type)
            truth_s.append(r["label"]["sentiment"])
            pred_s.append(c.sentiment)

    correct = sum(a == b for a, b in zip(truth_s, pred_s, strict=True))
    report = {
        "data": args.data.name,
        "split": args.split,
        "reviews": len(rows),
        "failed": failed,
        "model": llm.model,
        "prompt_version": PROMPT_VERSION,
        "type_macro_f1": round(float(f1_score(truth_t, pred_t, labels=list(TYPES), average="macro",
                                              zero_division=0)), 3),
        "sentiment_accuracy": round(correct / max(len(truth_s), 1), 3),
    }
    print(json.dumps(report, indent=2))
    if args.split == "test":
        RESULTS.parent.mkdir(exist_ok=True)
        RESULTS.write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
