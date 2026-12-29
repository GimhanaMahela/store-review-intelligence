import { NextResponse } from "next/server";
import { createMcpToken, revokeMcpToken } from "@/lib/mcp-tokens";
import { apiScope } from "@/lib/session";

/** POST: create a new MCP token (shown once; replaces the old one). */
export async function POST() {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  return NextResponse.json({ token: await createMcpToken(scope.workspaceId) }, { status: 201 });
}

/** DELETE: revoke the workspace's MCP token. */
export async function DELETE() {
  const scope = await apiScope();
  if (scope instanceof NextResponse) return scope;
  await revokeMcpToken(scope.workspaceId);
  return NextResponse.json({ ok: true });
}
