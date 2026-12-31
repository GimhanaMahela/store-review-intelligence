# Specs

One file per feature, copied from the "Feature specification: version 1" in the
project plan. Read the matching file before writing code (see AGENTS.md).

| ID | Feature | Priority | Week | Status | Tests |
|----|---------|----------|------|--------|-------|
| F1 | [Sign-in and workspace](F01-sign-in-and-workspace.md) | Must | 1 | Built | e2e `signed-out visitor…`, `…another workspace's data gets a 404` |
| F2 | [Connect a WooCommerce store](F02-connect-woocommerce.md) | Must | 1 | Built | e2e `owner connects a store…`, `store-url.test.ts`, `woocommerce.test.ts`, `crypto.test.ts` |
| F3 | [Review sync and inbox](F03-review-sync-and-inbox.md) | Must | 1 | Built | `test_sync.py`, e2e `…second sync adds no duplicates` |
| F4 | [Review classification](F04-review-classification.md) | Must | 2 | Built | `test_classify.py`, `test_budget.py`, `test_pipeline.py` |
| F5 | [Topic grouping](F05-topic-grouping.md) | Must | 2 | Built | `test_grouping.py` |
| F6 | [Priority score](F06-priority-score.md) | Must | 2 | Built | `test_scoring.py` |
| F7 | [Insights with evidence](F07-insights-with-evidence.md) | Must | 3 | Built | `test_insights.py` |
| F8 | [Approve, edit or reject](F08-approve-edit-reject.md) | Must | 3 | Built | `decisions.test.ts`, e2e 404 test |
| F9 | [Dashboard and product page](F09-dashboard-and-product-page.md) | Must | 3 | Built | e2e demo test |
| F10 | [Public demo](F10-public-demo.md) | Must | 4 | Built | `test_pipeline.py::test_demo_makes_no_llm_requests`, e2e demo tests |
| F11 | [MCP server](F11-mcp-server.md) | Should | 4 | Built | e2e `owner connects an MCP client…` |
| F12 | [Ask your reviews](F12-ask-your-reviews.md) | Should | 4 | Built | `test_ask.py`, e2e `demo: Ask your reviews…` |
| F13 | [CSV import](F13-csv-import.md) | Should | 4 | Built | `csv-import.test.ts`, e2e `owner imports a CSV…` |
| F14 | [Sample data for new accounts](F14-sample-data.md) | Added | 5 | Built | `sample-data.test.ts`, e2e `new owner loads sample data…` |

"Built" means the code and its tests exist and pass in CI. A feature is only
*done* when it also meets the Definition of done (below) on the live site.

## Definition of done

- [ ] Its acceptance tests pass in CI
- [ ] It works on the live site, not only on your computer
- [ ] Loading, empty and error states are designed
- [ ] Workspace separation is tested
- [ ] No secrets or personal data appear in logs
- [ ] AI changes pass the labelled review test
- [ ] The README or spec is updated
