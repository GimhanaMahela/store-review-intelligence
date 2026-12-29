# F10. Public demo (Must, week 4)

As a visitor, I want to see the product working without creating an account.

- Open a read-only workspace with precomputed results.
- Label the store and its reviews as sample data.
- Include one guided path: top problem, evidence, suggested action.

## Accept when
- The demo makes no LLM requests, so visitors cannot use up the free limit.
- Visitors cannot change any data.

## Implementation notes
- `python -m app.demo` builds it from `services/ai/data/sample_reviews.jsonl` (synthetic, labelled) through the real pipeline with an offline `SampleDataLLM`.
- `/demo/*` pages render the same components with `readOnly`; API routes only accept signed-in owners.
