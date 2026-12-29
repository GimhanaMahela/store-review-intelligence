import "server-only";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { pool } from "./db";

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : undefined;

export const googleEnabled = Boolean(google);

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  socialProviders: google,
  databaseHooks: {
    user: {
      create: {
        // F1: the first sign-in creates one workspace.
        after: async (user) => {
          await pool.query(
            "insert into workspaces (owner_id, name) values ($1, $2) on conflict (owner_id) do nothing",
            [user.id, "My store"],
          );
        },
      },
    },
  },
  plugins: [nextCookies()],
});
