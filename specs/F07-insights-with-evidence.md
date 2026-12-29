# F7. Insights with evidence (Must, week 3)

As a store owner, I want a clear action and proof that the problem is real.

- Write one insight per topic: problem, suggested action and supporting review IDs.
- Check that every ID exists, belongs to this store and belongs to this topic.
- Describe what customers report. Do not claim a technical cause without evidence.

## Accept when
- An insight with a fake or foreign review ID is blocked and logged.
- Every number shown in an insight is calculated by code, not written by the LLM.
- One click opens the supporting reviews.

## Implementation notes
- The LLM sees local refs `rev_1…rev_15`; code maps them to review ids, then `verify_evidence` checks store and topic in SQL.
- Blocks are written to `insight_blocks` (ids only, no text) and logged; one retry, then the topic waits for the next run.
- Any digit in the problem or action blocks the insight; counts on screen come from SQL.
