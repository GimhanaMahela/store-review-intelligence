# F3. Review sync and inbox (Must, week 1)

As a store owner, I want all my reviews in one searchable list.

- Import approved reviews page by page, then check for new ones once a day.
- Provide a "Sync now" button.
- Store the review text, rating, date and product. Replace the reviewer's email with a one-way hash, and do not store the name.
- Search text, and filter by product, rating, problem type and date.

## Accept when
- Running the same sync twice creates no duplicates.
- An interrupted import continues from the last saved page.
- Original review text is never changed by the AI.

## Implementation notes
- Unique `(store_id, external_id)`; inserts use `on conflict do nothing`.
- Page number saved in `jobs.progress` in the same transaction as the page's reviews.
- Daily: Vercel cron → `/cron/daily` on the AI service queues a sync per store. Later syncs ask for reviews `after` last sync minus one day.
- Customer hash: HMAC-SHA256 of the lower-cased email with `HASH_SECRET`.
- AI results live in `review_analysis`; `reviews.text` is only written by sync.
