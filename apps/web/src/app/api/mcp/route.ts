import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildMcpServer } from "@/lib/mcp-server";
import { workspaceForToken } from "@/lib/mcp-tokens";

/**
 * F11 MCP server (Streamable HTTP, stateless, JSON responses).
 * Auth: Authorization: Bearer sri_... (one revocable token per workspace).
 */
async function handle(request: Request): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const workspaceId = await workspaceForToken(auth.startsWith("Bearer ") ? auth.slice(7).trim() : null);
  if (!workspaceId) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "Invalid or revoked token" }, id: null },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    );
  }
  const appUrl = process.env.BETTER_AUTH_URL ?? new URL(request.url).origin;
  const server = buildMcpServer(workspaceId, appUrl);
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    void server.close();
  }
}

export const POST = handle;
export const GET = () => new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
export const DELETE = GET;
