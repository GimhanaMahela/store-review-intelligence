-- Store Review Intelligence: initial schema.
-- Rule: every table except auth tables and workspaces carries workspace_id,
-- and every application query filters by it.

create extension if not exists pgcrypto;
create extension if not exists vector;

-- Better Auth core tables (names and columns follow Better Auth's defaults).
create table if not exists "user" (
  id text primary key,
  name text not null,
  email text not null unique,
  "emailVerified" boolean not null default false,
  image text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

create table if not exists session (
  id text primary key,
  "expiresAt" timestamptz not null,
  token text not null unique,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user"(id) on delete cascade
);
create index if not exists session_user_idx on session ("userId");

create table if not exists account (
  id text primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user"(id) on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists account_user_idx on account ("userId");

create table if not exists verification (
  id text primary key,
  identifier text not null,
  value text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);

-- Application tables.
create table workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id text references "user"(id) on delete cascade,
  name text not null,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint workspaces_owner_unique unique (owner_id)
);
create unique index workspaces_single_demo on workspaces (is_demo) where is_demo;

create table stores (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  platform text not null check (platform in ('woocommerce', 'demo', 'csv', 'disconnected')),
  url text not null,
  encrypted_key text,
  encrypted_secret text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, url)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  external_id text not null,
  name text not null,
  unique (store_id, external_id)
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  external_id text not null,
  text text not null,
  rating smallint not null check (rating between 1 and 5),
  customer_hash text not null,
  reviewed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (store_id, external_id)
);
create index reviews_ws_date_idx on reviews (workspace_id, reviewed_at desc);
create index reviews_product_idx on reviews (product_id);
create index reviews_text_search_idx on reviews using gin (to_tsvector('english', text));

-- AI results live apart from the original reviews, so a new model can be
-- tested without touching source data.
create table review_analysis (
  review_id uuid primary key references reviews(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  type text not null check (type in ('quality','sizing','wrong_description','delivery','packaging','price','service','praise','other')),
  sentiment text not null check (sentiment in ('positive','neutral','negative')),
  severity smallint not null check (severity between 1 and 4),
  confidence real not null check (confidence between 0 and 1),
  model text not null,
  prompt_version text not null,
  analyzed_at timestamptz not null default now()
);
create index review_analysis_ws_idx on review_analysis (workspace_id, type);

create table review_embeddings (
  review_id uuid primary key references reviews(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  vector vector(384) not null,
  model text not null
);

create table topics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  name text not null,
  type text,
  score integer not null default 0 check (score between 0 and 100),
  score_parts jsonb not null default '{}'::jsonb,
  status text not null default 'active' check (status in ('active','retired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index topics_ws_score_idx on topics (workspace_id, status, score desc);

create table topic_reviews (
  topic_id uuid not null references topics(id) on delete cascade,
  review_id uuid not null references reviews(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  primary key (topic_id, review_id)
);
create index topic_reviews_review_idx on topic_reviews (review_id);

create table insights (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  topic_id uuid not null unique references topics(id) on delete cascade,
  problem text not null,
  action text not null,
  status text not null default 'draft' check (status in ('draft','approved','rejected','fixed')),
  original_ai_text jsonb not null,
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table insight_evidence (
  insight_id uuid not null references insights(id) on delete cascade,
  review_id uuid not null references reviews(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  primary key (insight_id, review_id)
);

create table insight_decisions (
  id uuid primary key default gen_random_uuid(),
  insight_id uuid not null references insights(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id text not null,
  decision text not null check (decision in ('approve','edit','reject','fixed')),
  reason text,
  decided_at timestamptz not null default now()
);

-- Insights blocked by the evidence check (F7). Stores ids, never review text.
create table insight_blocks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  topic_id uuid references topics(id) on delete cascade,
  reason text not null,
  bad_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  store_id uuid references stores(id) on delete cascade,
  type text not null check (type in ('sync','analyze')),
  status text not null default 'queued' check (status in ('queued','running','paused','failed','done')),
  progress jsonb not null default '{}'::jsonb,
  attempts integer not null default 0,
  error text,
  run_after timestamptz not null default now(),
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index jobs_ready_idx on jobs (status, run_after);
create unique index jobs_one_active_per_store on jobs (store_id, type) where status in ('queued','running','paused');

-- Shared daily LLM budget (the provider limit is per API key, not per workspace).
create table llm_usage (
  day date primary key,
  requests integer not null default 0,
  tokens integer not null default 0
);
