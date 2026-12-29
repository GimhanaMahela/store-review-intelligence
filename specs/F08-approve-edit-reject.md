# F8. Approve, edit or reject (Must, week 3)

As a store owner, I want the final say on every recommendation.

- New insights start as "Draft".
- The owner can approve, edit or reject, with an optional reason.
- Approved insights can be marked "Fixed".

## Accept when
- Draft insights are clearly labelled and excluded from reports.
- The original AI text is kept after an edit.
- Each decision records who made it and when.

## Implementation notes
- `PATCH /api/insights/:id`; transitions in `apps/web/src/lib/decisions.ts`.
- `insights.original_ai_text` is never updated by the web app; edits set `edited = true`.
- `insight_decisions` stores user id, decision, reason and time. (No reports exist yet; when they do, filter `status in ('approved','fixed')`.)
