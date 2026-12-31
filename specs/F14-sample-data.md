# F14. Sample data for new accounts

As a new user without a store at hand, I want to fill my workspace with sample
data so that I can try every feature, including approving insights.

- Offer "Load sample data" on the empty dashboard.
- Copy the public demo's reviews, topics, insights and example questions into the user's own workspace.
- Say clearly that the data is made up, and let the owner remove it in one step.

## Accept when
- Loading makes no LLM requests.
- It only works in a workspace without a store, so made-up reviews are never added to real ones by this button.
- Insights arrive as drafts the owner can approve; the public demo does not change.
- Removing it deletes every sample review, result and question, and it can be loaded again.

## Implementation notes
- `apps/web/src/lib/sample-data.ts` copies rows in one transaction. The workspace row is locked, so a double click loads it once.
- New ids are `md5(target workspace id + old id)`, so links between copied rows need no lookup table.
- The store has `platform = 'demo'`: never synced or re-analysed.
