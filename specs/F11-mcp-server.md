# F11. MCP server (Should, week 4)

Let Claude or Cursor read top problems, search reviews and open evidence. It is
read-only and uses one revocable token per workspace.

## Acceptance
- The owner creates a token on the Store page. It is shown once; only its
  SHA-256 hash and last 4 characters are stored. One active token per workspace;
  creating a new one revokes the old one.
- `POST /api/mcp` (Streamable HTTP, stateless, JSON responses) needs
  `Authorization: Bearer sri_…`. Missing, wrong or revoked tokens get 401.
- Four tools, all `readOnlyHint: true`: `list_products`, `top_problems`,
  `search_reviews`, `get_evidence`. They read through `wsQuery`, so they only
  see the token's workspace; another workspace's insight id returns "not found".
- Results are numbers from SQL and review text marked as customer data. No tool
  writes anything.

## Implementation
`apps/web/src/lib/mcp-server.ts`, `lib/mcp-tokens.ts`, `app/api/mcp/route.ts`,
`app/api/mcp-token/route.ts`, `components/McpCard.tsx`.

## Tests
e2e `owner connects an MCP client with a token, and a revoked token stops working`.
