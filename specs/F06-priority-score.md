# F6. Priority score (Must, week 2)

As a store owner, I want to know what to fix first and why.

- Calculate a score from 0 to 100 with the formula below.
- Show each part of the score beside the total.

| Part | Weight | Calculation (each from 0 to 1) | Example | Points |
|---|---|---|---|---|
| Severity | 40 | (average severity − 1) ÷ 3 | 2.8 → 0.6 | 24 |
| Reach | 30 | share of the product's reviewers affected ÷ 10%, max 1 | 6% → 0.6 | 18 |
| Growth | 20 | (last 30 days − previous 30) ÷ max(previous 30, 5), clipped 0–1 | 12 after 8 → 0.5 | 10 |
| Sentiment | 10 | share of the topic's reviews that are negative | 90% → 0.9 | 9 |
| **Total** | 100 | | | **61** |

High ≥ 60, medium 35–59, low < 35.

## Accept when
- The same data always gives the same score.
- The worked example is a unit test that returns 61.

## Implementation notes
- `services/ai/app/scoring.py` (pure). Time windows are measured back from the store's newest review, not the clock, so scores do not drift.
