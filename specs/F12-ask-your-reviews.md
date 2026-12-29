# F12. Ask your reviews (Should, week 4)

Answer questions such as "Why are returns rising for this shirt?" with cited
reviews. Say "not enough evidence" when fewer than 3 reviews match.

## Acceptance
- Retrieval is pgvector cosine search over the workspace's review embeddings
  (similarity ≥ 0.63; ≥ 0.5 when the question names exactly one product, and
  then only that product's reviews).
- Fewer than 3 matching reviews: "Not enough evidence", and no LLM call.
- The LLM gets the question and the candidate reviews as JSON data, no tools,
  and returns `{answer, citations, enough_evidence}`.
- Code keeps an answer only if it cites at least 3 of the candidate reviews and
  contains no digits outside product names. One retry, then "unverified".
- Every answer shows "Based on N cited reviews" (N from SQL) linking to the
  review inbox filtered to exactly those reviews.
- 20 questions per workspace per day. The demo shows saved answers only.

## Implementation
`services/ai/app/ask.py` (`POST /ask`), `apps/web/src/app/api/ask/route.ts`,
`components/AskView.tsx`, `components/AskForm.tsx`, pages `/app/ask`, `/demo/ask`.

## Tests
`services/ai/tests/test_ask.py`, e2e `demo: Ask your reviews…`.
