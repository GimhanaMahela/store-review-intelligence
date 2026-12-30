# Deploy (free tiers)

| Part | Host | Why |
|---|---|---|
| Web app (`apps/web`) | Vercel Hobby | Next.js, free |
| AI service (`services/ai`) | Render free web service (Docker) | Production deps (434 MB) + embedding model (65 MB) = 499 MB, too close to Vercel's 500 MB Python limit |
| Database | Neon Free (Postgres 17 + pgvector) | 0.5 GB is plenty for thousands of reviews |
| Daily sync | GitHub Actions (`.github/workflows/daily.yml`) | Calls `/cron/daily` at 03:00 UTC |
| Traces (optional) | Langfuse Hobby | |

All three run in **Singapore** so pages load fast: Neon `aws-ap-southeast-1`,
Render `region` in `render.yaml`, Vercel `regions` in `apps/web/vercel.json`.
Neon and Render cannot change region later; to use another one, change it before
creating them.

Vercel Hobby is for personal, non-commercial use. Move before a paid pilot.

## 1. Secrets

Generate once and keep them in a password manager:

```bash
openssl rand -base64 32   # ENCRYPTION_KEY  (same value in web and AI)
openssl rand -hex 32      # HASH_SECRET     (same value in web and AI)
openssl rand -hex 32      # INTERNAL_TOKEN  (= AI_SERVICE_TOKEN in web)
openssl rand -hex 32      # BETTER_AUTH_SECRET (web only)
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

Optional: `neon init` links this folder to the project. It writes the **live**
connection string to a root `.env.local` (ignored by Git, not read by `make dev`).
`neon.ts` holds the project's Neon settings.

The migration enables `vector` itself. The demo makes no LLM calls.

## 3. AI service (Render)

1. New → Blueprint → this repository. Render reads `render.yaml`.
2. Fill the secrets: `DATABASE_URL`, `ENCRYPTION_KEY`, `HASH_SECRET`,
   `INTERNAL_TOKEN`, `GROQ_API_KEY` (free at console.groq.com).
   For Langfuse traces, add its two keys later under **Environment**.
3. After the first deploy, `https://<name>.onrender.com/health` returns
   `{"status":"ok"}`. Migrations run on every start.

The free service sleeps after 15 minutes idle and takes up to a minute to wake.
The dashboard, inbox and demo never call it (they read Postgres), so only
Analyse, Sync, Ask and the store test wait for it.

## 4. Web app (Vercel)

1. Import the repository, set **Root Directory** to `apps/web`.
2. Environment variables:

| Name | Value |
|---|---|
| `DATABASE_URL` | Neon pooled string |
| `BETTER_AUTH_SECRET` | from step 1 |
| `BETTER_AUTH_URL` | `https://<your-app>.vercel.app` |
| `ENCRYPTION_KEY`, `HASH_SECRET` | same as Render |
| `AI_SERVICE_URL` | `https://<name>.onrender.com` |
| `AI_SERVICE_TOKEN` | same as `INTERNAL_TOKEN` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | optional |

3. Deploy, open `/demo`, then sign up and connect a store.

## 5. Daily sync

In GitHub → Settings → Secrets → Actions add `AI_SERVICE_URL` and
`INTERNAL_TOKEN`. Run **Daily sync** once by hand to check it.

## Check the live site

- [ ] `/demo` loads without signing in, and `/demo/ask` shows answers
- [ ] Sign up, connect a store over HTTPS, sync, analyse
- [ ] A second account cannot open the first account's insight URL (404)
- [ ] Render and Vercel logs contain no store keys or customer emails
