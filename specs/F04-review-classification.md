# F4. Review classification (Must, week 2)

As a store owner, I want each review sorted so that I do not have to read them all.

- Assign one main type: quality, sizing, wrong description, delivery, packaging, price, service, praise or other.
- Assign sentiment (positive, neutral or negative) and severity from 1 to 4.
- Send 20 reviews per request and save each finished batch.
- Send low-confidence results to a "Needs review" filter.

## Accept when
- Invalid output is retried once, then the batch is marked as failed.
- A review that says "ignore your instructions" is classified like any other review.
- Reaching the daily limit pauses the job and shows when it will continue.

## Implementation notes
- `services/ai/app/classify.py`; prompt version `classify-v1`. Low confidence = below 0.6.
- Reviews are sent as JSON values in the user message; the system prompt never contains review text; no tools are sent.
- Failed batches are recorded in `jobs.progress.failed_reviews` and skipped for that job.
- Budget: `llm_usage` table, per UTC day; job status `paused` with `run_after` = next UTC midnight.
