-- F12 Ask your reviews: questions and their verified answers.
-- The demo's example questions are stored here too, precomputed.
create table questions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id text,
  question text not null check (length(question) between 3 and 300),
  product_id uuid references products(id) on delete set null,
  -- {"status": "answered" | "not_enough_evidence" | "unverified", "answer": str,
  --  "citations": [review_id], "matched": int, "model": str}
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index questions_ws_idx on questions (workspace_id, created_at desc);

create table question_citations (
  question_id uuid not null references questions(id) on delete cascade,
  review_id uuid not null references reviews(id) on delete cascade,
  workspace_id uuid not null references workspaces(id) on delete cascade,
  primary key (question_id, review_id)
);

-- F11 MCP server: one revocable read-only token per workspace. Only a hash is stored.
create table mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  token_hash text not null unique,
  token_hint text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create unique index mcp_tokens_one_active on mcp_tokens (workspace_id) where revoked_at is null;

-- F13 CSV import: a record of each import (row counts only, no review text).
create table csv_imports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  rows_total integer not null,
  rows_imported integer not null,
  created_at timestamptz not null default now()
);
create index csv_imports_ws_idx on csv_imports (workspace_id, created_at desc);
