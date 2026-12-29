# F1. Sign-in and workspace (Must, week 1)

As a store owner, I want a private workspace so that nobody else can see my reviews.

- Sign in with email or Google.
- The first sign-in creates one workspace.

## Accept when
- A signed-out visitor who opens a private page goes to sign-in.
- A user who requests another workspace's data gets a 404.

## Implementation notes
- Better Auth (`apps/web/src/lib/auth.ts`); Google is enabled when `GOOGLE_CLIENT_ID/SECRET` are set.
- Workspace created by a `databaseHooks.user.create.after` hook, with a fallback in `session.ts`.
- `src/proxy.ts` redirects requests without a session cookie; pages and routes still validate the session.
- All workspace reads go through `wsQuery`, which refuses SQL without `workspace_id = $1`.
