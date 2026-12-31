/**
 * Address of an AI service endpoint, or null when the service is not set up.
 * On Vercel, AI_SERVICE_URL comes from the service binding in vercel.json;
 * locally it comes from .env.local.
 */
export function aiServiceUrl(path: string): URL | null {
  const base = process.env.AI_SERVICE_URL;
  if (!base || !process.env.AI_SERVICE_TOKEN) return null;
  return new URL(path, base.endsWith("/") ? base : `${base}/`);
}
