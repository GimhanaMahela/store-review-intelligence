# Deploy (free tiers)

| Part | Host | Why |
|---|---|---|
| Web app (`apps/web`) | Vercel, service `web` (public) | Next.js |
| AI service (`services/ai`) | Vercel, service `ai` (internal) | Same project; only `web` can call it, plus `/cron/daily` |
| Database | Neon Free (Postgres + pgvector) | 0.5 GB is plenty for thousands of reviews |
| Daily sync | GitHub Actions (`.github/workflows/daily.yml`) | Calls `/cron/daily` at 03:00 UTC |
| Traces (optional) | Langfuse Hobby | |

`vercel.json` in the repo root defines both services. Vercel and Neon both run in
**Singapore** (`regions` in `vercel.json`, `aws-ap-southeast-1` on Neon) so pages
load fast. Neon cannot change region later.

Vercel Services and large functions (the AI bundle is about 490 MB) are in beta.
Vercel Hobby is for personal, non-commercial use. Move before a paid pilot.

## 1. Secrets

Generate once and keep them in a password manager:

```bash
openssl rand -base64 32   # ENCRYPTION_KEY
openssl rand -hex 32      # HASH_SECRET
openssl rand -hex 32      # INTERNAL_TOKEN (AI_SERVICE_TOKEN is the same value)
openssl rand -hex 32      # BETTER_AUTH_SECRET
```

Never set `ALLOW_INSECURE_STORES` in production.

## 2. Database (Neon)

1. Create a project in **AWS Asia Pacific 1 (Singapore)**, copy the **pooled** connection
   string; it ends with `?sslmode=require`.
2. Apply the schema and the demo workspace from your computer:

```bash
cd services/ai
DATABASE_URL='postgresql://…?sslmode=require' SRI_NO_ENV_FILE=1 uv run python -m app.migrate
DATABASE_URL='postgresql://…?sslmode=require' SRI_NO_ENV_FILE=1 \
  ENCRYPTION_KEY=… HASH_SECRET=… uv run python -m app.demo
```

**Vercel does not run migrations.** Run `app.migrate` yourself before deploying a
change that adds a file to `db/migrations`.

Optional: `neon init` links this folder to the project. It writes the **live**
connection string to a root `.env.local` (ignored by Git, not read by `make dev`).
`neon.ts` holds the project's Neon settings.

The migration enables `vector` itself. The demo makes no LLM calls.

## 3. Vercel

1. Import the repository. Keep **Root Directory** at `./` and the preset **Services**.
2. Environment variables, for **Production** only (both services share them):

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon pooled string |
| `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`, `HASH_SECRET` | from step 1 |
| `INTERNAL_TOKEN`, `AI_SERVICE_TOKEN` | the same value, from step 1 |
| `GROQ_API_KEY` | free at console.groq.com |
| `VERCEL_SUPPORT_LARGE_FUNCTIONS` | `1` |
| `BETTER_AUTH_URL` | `https://<your-app>.vercel.app`, once you know it; then redeploy |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional |

Do **not** set `AI_SERVICE_URL`: the binding in `vercel.json` provides it.

3. Deploy, open `/demo`, then sign up and connect a store.

The build saves the embedding model inside the AI bundle, so it is not downloaded
when the service starts.

## 4. Daily sync

In GitHub → Settings → Secrets → Actions add `AI_SERVICE_URL` (the site address, e.g.
`https://<your-app>.vercel.app`) and `INTERNAL_TOKEN`. Run **Daily sync** once by hand
to check it.

## Alternative: AI service on Render

`render.yaml` runs the same service from its Dockerfile, which also applies
migrations on every start. Creating it asks for a payment card, even on the free
plan. To use it, remove the `ai` service, its binding and the `/cron/daily` rewrite
from `vercel.json`, and set `AI_SERVICE_URL` to the Render address on Vercel and in
the GitHub secrets.

## Check the live site

- [ ] `/demo` loads without signing in, and `/demo/ask` shows answers
- [ ] `/cron/daily` returns 401 in a browser, and `/health` returns 404
- [ ] Sign up, connect a store over HTTPS, sync, analyse
- [ ] A second account cannot open the first account's insight URL (404)
- [ ] Vercel logs contain no store keys or customer emails
