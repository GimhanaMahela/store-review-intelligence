# Store Review Intelligence

[![CI](https://github.com/GimhanaMahela/store-review-intelligence/actions/workflows/ci.yml/badge.svg)](https://github.com/GimhanaMahela/store-review-intelligence/actions/workflows/ci.yml)

Connect a WooCommerce store and see which product problems customers keep
reporting, with the original reviews as proof.

> "Customers report that this shirt runs small. Update the size guide." The
> owner opens every review behind it with one click.

The difference from general feedback tools is **evidence**: code rejects any
insight that does not cite real reviews from that store and that topic.

*Working title. Version 1 assumes English reviews.*

![Guided tour: dashboard, an insight with its evidence, Ask your reviews](docs/media/tour.gif)

| Top problems, ranked | Every insight cites real reviews | Ask, or hear "not enough evidence" |
|---|---|---|
| ![Dashboard](docs/media/dashboard.png) | ![Insight with evidence](docs/media/insight.png) | ![Ask your reviews](docs/media/ask.png) |

## How it works

```mermaid
flowchart LR
  W[WooCommerce store] -->|1. read-only REST key| S[2. Sync<br/>page by page]
  S --> DB[(Neon Postgres<br/>+ pgvector)]
  subgraph AI service · FastAPI + LangGraph
    C[3. Classify<br/>20 reviews / request] --> E[4. Embed<br/>FastEmbed, local]
    E --> G[5. Group<br/>HDBSCAN] --> N[6. Name topics<br/>LLM] --> P[7. Priority score<br/>pure code]
    P --> I[8. Insight + evidence check] --> H{{Owner approves,<br/>edits or rejects}}
  end
  DB <--> C
  DB --> WEB[Next.js dashboard<br/>reads Postgres directly]
  H -.-> WEB
```

- **Next.js** reads finished results straight from Postgres, so the dashboard
  and demo work even when the AI service is idle.
- **LangGraph** runs steps 3–8. Each node saves its results; checkpoints live
  in Postgres, so an interrupted job resumes where it stopped.
- **Jobs** are rows in a Postgres `jobs` table. Hitting the daily LLM budget
  pauses a job until the limit resets; the UI says when it will continue.

## Features

| | Feature | |
|---|---|---|
| F1–F3 | Sign-in, workspace, WooCommerce connection, review sync and inbox | read-only key, encrypted at rest |
| F4–F6 | Classify reviews, group them into topics, priority score | LLM + local embeddings + HDBSCAN + pure code |
| F7–F8 | Insights with evidence; owner approves, edits or rejects | every claim cites verified reviews |
| F9–F10 | Dashboard, product page, public demo | demo makes no LLM calls |
| F11 | **MCP server**: Claude or Cursor can read top problems and evidence | read-only tools, one revocable token |
| F12 | **Ask your reviews**: questions answered with cited reviews | says "not enough evidence" instead of guessing |
| F13 | **CSV import** for stores that are not on WooCommerce | row errors shown before saving |
| F14 | **Sample data** for new accounts, loaded and removed in one click | copies the demo, no LLM calls |

### Ask your reviews

Open **Ask** and type a question, e.g. "Why are customers returning the T-shirt?"
The service finds similar reviews with pgvector. With fewer than 3 matches it
answers "Not enough evidence" without calling the LLM. Otherwise the answer must
cite at least 3 of those reviews, or it is not shown. "Based on N cited reviews"
opens exactly those reviews. Try it without signing in at `/demo/ask`.

### Use it from Claude or Cursor (MCP)

On the **Store** page press **Create token**, then:

```bash
claude mcp add --transport http reviews https://<your-app>/api/mcp \
  --header "Authorization: Bearer sri_…"
```

Tools: `list_products`, `top_problems`, `search_reviews`, `get_evidence`. All are
read-only and see only your workspace. Revoke the token on the same page.

### CSV import

On the **Store** page choose a CSV with `text`, `date`, `rating` and `product`
columns (optional `email`, which is hashed, never stored). Every row error is
listed before anything is saved. Up to 1,000 rows; re-importing a file adds no
duplicates. Example: [`apps/web/public/sample-reviews.csv`](apps/web/public/sample-reviews.csv).

## Trust controls

| Risk | Control |
|---|---|
| Badly formatted AI output | Pydantic schema check, one retry, then the batch is marked failed |
| Invented problems | Code checks every cited review id exists, belongs to the store and to the topic; failures are blocked and logged |
| Numbers made up by the LLM | Any digit in AI text blocks the insight; every count on screen comes from SQL |
| Commands hidden inside reviews | Review text is sent only as JSON data; the model gets no tools |
| Free limit reached | Daily request/token budget in Postgres; job pauses and resumes |
| Crash during analysis | LangGraph checkpoints in Postgres; idempotent steps |
| Wrong recommendation | Insights start as Draft; the owner approves, edits or rejects; the AI text is kept |
| Data visible across workspaces | Every query filters by `workspace_id` (enforced in code); tested end to end |
| Answers that guess | Ask needs 3+ matching reviews and 3+ valid citations, else "Not enough evidence" |
| MCP token misuse | Read-only tools, token stored as a hash, one per workspace, revocable |
| Store keys leaking | AES-256-GCM at rest, never returned by the API; CI greps logs for test keys |

## Try it locally

Needs Docker, Node 24 + pnpm, Python 3.12 + [uv](https://docs.astral.sh/uv/).

```bash
make install
make db                     # Postgres + pgvector on :5544
cp services/ai/.env.example services/ai/.env       # fill ENCRYPTION_KEY, HASH_SECRET, INTERNAL_TOKEN
cp apps/web/.env.example apps/web/.env.local       # same ENCRYPTION_KEY/HASH_SECRET; AI_SERVICE_TOKEN = INTERNAL_TOKEN
make demo                   # migrations + sample workspace (no LLM calls)
make dev                    # AI service :8000, fake store :8099, web :3000
```

Open http://localhost:3000/demo for the demo. To try a connection, sign up and
connect `http://localhost:8099` with key `ck_test_key_123` and secret
`cs_test_secret_123` (needs `ALLOW_INSECURE_STORES=1` in both env files).
Analysis needs a free `GROQ_API_KEY`.

### Real WooCommerce test store

`make store` runs WordPress + WooCommerce in Docker on http://localhost:8088,
loads the 4 sample products and 200 sample reviews, and prints a **read-only**
REST API key.

| Home | Product page |
|---|---|
| ![Store home page](docs/media/store-home.jpg) | ![Product page with images, sizes and a size guide](docs/media/store-product.jpg) |

It is a working shop: product images, descriptions, size guides, sizes and
colours, categories, cart, and a checkout with a test payment. Edit
`store/catalog.json` or `store/images/` and run `make store` again to update it;
product ids, reviews and the API key are kept. The product images are original
drawings made by `store/images/build.mjs`.

To use the agent with it, connect it on the Store page (needs `ALLOW_INSECURE_STORES=1`).
Store admin: http://localhost:8088/wp-admin (`admin` / `admin`, local only).
Add a review in the store, press **Sync now**, and only the new one is imported.

Local-only shortcut: WooCommerce accepts key/secret login only over HTTPS, so
this test store treats the agent's REST API requests as HTTPS (see `docker-compose.yml`).
Real stores must use HTTPS. `make store-reset` deletes only the test store.

## Checks

`make check` runs ruff, mypy and pytest for the AI service and eslint, tsc and
Vitest for the web app. CI also builds the app and runs 8 Playwright browser
tests: the demo, sign-in redirect, store connection and sync, workspace
isolation, Ask, CSV import and the MCP server with a revoked token. No merge to
`main` while a check fails.

## Accuracy

`make eval` runs the real classifier on the labelled set and reports problem-type
macro F1 and sentiment accuracy (targets: 0.80 and 90%). Only the score on the
held-out `test` split is published (in `services/ai/eval/results.json`).

**No score is published yet.** The current labelled set
(`services/ai/data/sample_reviews.jsonl`) is synthetic sample data written for
the demo. Scores on it would overstate real accuracy.

To get a real number: export 200 real reviews to a CSV (`text`, `rating`), run
`make label CSV=reviews.csv` (one keypress per answer, resumable, no emails
kept, file is gitignored), then `make eval-real`. Each review goes to the `dev`
or `test` half by a hash of its text; tune prompts on `dev`, publish only `test`.

## Known limits

- English only. Product names come from WooCommerce; reviews edited in the store after import are not updated.
- Topic grouping runs within each product and problem type, so a problem the classifier splits across two types becomes two topics.
- HDBSCAN settings were tuned on the synthetic sample set; tune them again on real data.
- Vercel Hobby is personal, non-commercial use only. Move before a paid pilot.
- The AI service bundle is about 490 MB, so it relies on Vercel's large functions, which are in beta, as is Vercel Services.

## Deploy

Web app and AI service together on Vercel (`vercel.json`), database on Neon, daily
sync from GitHub Actions. The AI service can also run on Render or any Docker host. Step by step: [docs/DEPLOY.md](docs/DEPLOY.md).

## Repository

```
apps/web/        Next.js 16, Tailwind, Better Auth
services/ai/     FastAPI, LangGraph, FastEmbed, HDBSCAN, Groq
db/migrations/   SQL schema
specs/           one spec per feature (F1–F14) and the definition of done
AGENTS.md        rules and commands for coding agents
```
