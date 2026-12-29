"""Hand-label real reviews for `make eval`.

    uv run python scripts/label.py reviews.csv            # CSV with text + rating columns
    uv run python scripts/label.py reviews.csv --out data/real_labels.jsonl

Shows one review at a time and asks for its problem type, sentiment and
severity. Progress is saved after every review, so you can stop with Ctrl+C
and run the same command again to continue. Each review is put in the dev or
test split by a hash of its text (about half each), so the split never changes.

Only text, rating, labels and split are written: no names or emails. The output
holds real customer text, so it is gitignored; do not commit it.

Then: uv run python -m app.eval --data data/real_labels.jsonl --split test
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path

TYPES = ("quality", "sizing", "wrong_description", "delivery", "packaging", "price", "service", "praise", "other")
SENTIMENTS = ("positive", "neutral", "negative")
DEFAULT_OUT = Path(__file__).resolve().parents[1] / "data" / "real_labels.jsonl"


def review_key(text: str) -> str:
    return hashlib.sha256(" ".join(text.split()).lower().encode()).hexdigest()[:16]


def split_for(text: str) -> str:
    return "test" if int(review_key(text), 16) % 2 else "dev"


def read_reviews(path: Path) -> list[dict]:
    if path.suffix == ".jsonl":
        rows = [json.loads(line) for line in path.read_text().splitlines() if line.strip()]
    else:
        with path.open(newline="", encoding="utf-8-sig") as f:
            rows = list(csv.DictReader(f))
    out, seen = [], set()
    for r in rows:
        low = {k.strip().lower(): v for k, v in r.items() if k}
        text = str(low.get("text") or low.get("review") or low.get("comment") or "").strip()
        try:
            rating = int(float(low.get("rating") or low.get("stars") or 0))
        except ValueError:
            rating = 0
        if not text or not 1 <= rating <= 5 or review_key(text) in seen:
            continue
        seen.add(review_key(text))
        out.append({"text": text, "rating": rating})
    return out


def ask(prompt: str, choices: tuple[str, ...]) -> str:
    menu = "  ".join(f"{i + 1}={c}" for i, c in enumerate(choices))
    while True:
        a = input(f"{prompt} [{menu}] ").strip().lower()
        if a.isdigit() and 1 <= int(a) <= len(choices):
            return choices[int(a) - 1]
        if a in choices:
            return a
        if a == "q":
            raise KeyboardInterrupt


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("input", type=Path)
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT)
    ap.add_argument("--limit", type=int, default=200)
    args = ap.parse_args()

    done = set()
    if args.out.exists():
        done = {review_key(json.loads(line)["text"]) for line in args.out.read_text().splitlines() if line.strip()}
    todo = [r for r in read_reviews(args.input) if review_key(r["text"]) not in done]
    todo = todo[: max(0, args.limit - len(done))]
    print(f"{len(done)} labelled, {len(todo)} to go. Type a number or name; q to stop.\n")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    try:
        with args.out.open("a") as f:
            for n, r in enumerate(todo, 1):
                print(f"--- {len(done) + n}/{len(done) + len(todo)}  rating {r['rating']}/5\n{r['text']}\n")
                label = {
                    "type": ask("type", TYPES),
                    "sentiment": ask("sentiment", SENTIMENTS),
                    "severity": int(ask("severity", ("1", "2", "3", "4"))),
                }
                f.write(json.dumps({**r, "label": label, "split": split_for(r["text"])}) + "\n")
                f.flush()
                print()
    except (KeyboardInterrupt, EOFError):
        print("\nSaved. Run the same command to continue.")
        sys.exit(0)


if __name__ == "__main__":
    main()
