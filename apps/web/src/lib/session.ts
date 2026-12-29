import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import { pool } from "./db";

export type Scope = {
  workspaceId: string;
  userId: string | null;
  /** URL prefix for links: "/app" for owners, "/demo" for the public demo. */
  base: "/app" | "/demo";
  readOnly: boolean;
  workspaceName: string;
};

async function workspaceFor(userId: string): Promise<{ id: string; name: string }> {
  const found = await pool.query<{ id: string; name: string }>(
    "select id, name from workspaces where owner_id = $1",
    [userId],
  );
  if (found.rows[0]) return found.rows[0];
  // Fallback if the sign-up hook did not run (for example an older account).
  const created = await pool.query<{ id: string; name: string }>(
    `insert into workspaces (owner_id, name) values ($1, 'My store')
     on conflict (owner_id) do update set name = workspaces.name returning id, name`,
    [userId],
  );
  return created.rows[0];
}

export async function getOwnerScope(): Promise<Scope | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const ws = await workspaceFor(session.user.id);
  return { workspaceId: ws.id, userId: session.user.id, base: "/app", readOnly: false, workspaceName: ws.name };
}

/** For pages: a signed-out visitor goes to sign-in. */
export async function requireOwnerScope(): Promise<Scope> {
  const scope = await getOwnerScope();
  if (!scope) redirect("/sign-in");
  return scope;
}

/** For API routes: returns the scope, or a 401 response to send back. */
export async function apiScope(): Promise<Scope | NextResponse> {
  const scope = await getOwnerScope();
  return scope ?? NextResponse.json({ error: "Sign in required" }, { status: 401 });
}

export async function getDemoScope(): Promise<Scope | null> {
  const res = await pool.query<{ id: string; name: string }>("select id, name from workspaces where is_demo limit 1");
  const ws = res.rows[0];
  return ws ? { workspaceId: ws.id, userId: null, base: "/demo", readOnly: true, workspaceName: ws.name } : null;
}

export const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });
