# F5. Topic grouping (Must, week 2)

As a store owner, I want similar complaints combined so that I see one problem, not 20 messages.

- Create an embedding for each review and group similar negative or neutral reviews with HDBSCAN.
- Use the LLM only to write a short name for each group.
- Require at least 3 reviews from 3 different customers.
- Leave unmatched reviews ungrouped.

## Accept when
- "Runs small" and "had to order a size up" land in the same topic in the test set.
- Smaller groups are not shown as topics.
- Existing topics keep their ID after a new sync when most of their reviews are unchanged.

## Implementation notes
- FastEmbed `BAAI/bge-small-en-v1.5` (384 dims), stored in `review_embeddings` (pgvector).
- Grouped per (product, problem type), then HDBSCAN with `min_cluster_size = max(3, n // 5)`, `min_samples = 3` (tuned on the sample set: smaller values split one problem into many tiny topics).
- A topic keeps its id when more than half of its old reviews are in the new group; unmatched old topics are retired.
