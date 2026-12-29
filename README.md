# Store Review Intelligence

Connect a WooCommerce store and see which product problems customers keep
reporting, with the original reviews as proof.

> "Customers report that this shirt runs small. Update the size guide." The
> owner opens every review behind it with one click.

The difference from general feedback tools is **evidence**: code rejects any
insight that does not cite real reviews from that store and that topic.

*Working title. Version 1 assumes English reviews.*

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
REST API key. Connect it on the Store page (needs `ALLOW_INSECURE_STORES=1`).
Store admin: http://localhost:8088/wp-admin (`admin` / `admin`, local only).
Add a review in the store, press **Sync now**, and only the new one is imported.

Local-only shortcut: WooCommerce accepts key/secret login only over HTTPS, so
this test store treats its REST API requests as HTTPS (see `docker-compose.yml`).
Real stores must use HTTPS. `make store-reset` deletes only the test store.

## Checks

`make check` runs ruff, mypy and pytest for the AI service and eslint, tsc and
Vitest for the web app. CI also builds the app and runs one Playwright browser
test covering the demo, sign-in redirect, store connection and sync, and
workspace isolation. No merge to `main` while a check fails.

## Accuracy

`make eval` runs the real classifier on the labelled set and reports problem-type
macro F1 and sentiment accuracy (targets: 0.80 and 90%). Only the score on the
held-out `test` split is published (in `services/ai/eval/results.json`).

**No score is published yet.** The current labelled set
(`services/ai/data/sample_reviews.jsonl`) is synthetic sample data written for
the demo. Scores on it would overstate real accuracy. The plan's week 2 task is
to hand-label 200 real reviews and score on those.

## Known limits

- English only. Product names come from WooCommerce; reviews edited in the store after import are not updated.
- Topic grouping runs within each product and problem type, so a problem the classifier splits across two types becomes two topics.
- HDBSCAN settings were tuned on the synthetic sample set; tune them again on real data.
- Vercel Hobby is personal, non-commercial use only. Move before a paid pilot.
- FastEmbed + scikit-learn must fit Vercel's 500 MB Python bundle. If not, deploy `services/ai/Dockerfile` to Render's free plan.

## Deploy

| Part | Where | Notes |
|---|---|---|
| Web (`apps/web`) | Vercel Hobby | Set env from `apps/web/.env.example` |
| AI service (`services/ai`) | Vercel Functions (`vercel.json`, 300 s) or Render (`Dockerfile`) | Set `CRON_SECRET` = `INTERNAL_TOKEN` for the daily cron |
| Database | Neon Free with pgvector | Run `make migrate` and `make demo` against it |
| Traces | Langfuse Hobby | Optional: `LANGFUSE_PUBLIC_KEY` / `LANGFUSE_SECRET_KEY` |

## Repository

```
apps/web/        Next.js 16, Tailwind, Better Auth
services/ai/     FastAPI, LangGraph, FastEmbed, HDBSCAN, Groq
db/migrations/   SQL schema
specs/           one spec per feature (F1–F13) and the definition of done
AGENTS.md        rules and commands for coding agents
```
