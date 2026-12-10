/**
 * Secure local-only Super Admin bootstrap CLI script.
 * Usage:
 *   node scripts/bootstrap-super-admin.mjs <user-email> [reason]
 *
 * Security controls:
 * - Refuses to run if NODE_ENV === "production".
 * - Reads .env.local directly on the local machine (no secret ever enters browser DevTools).
 * - Requires SUPER_ADMIN_BOOTSTRAP_SECRET to be configured (non-placeholder, >= 24 chars).
 * - Verifies the target user exists and has a confirmed email in Supabase Auth.
 * - Calls public.bootstrap_super_admin (idempotent; blocks repeat bootstrap if another super_admin exists).
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

if (process.env.NODE_ENV === "production") {
  console.error("Blocked: local bootstrap script cannot run in production mode.");
  process.exit(1);
}

const targetEmail = process.argv[2]?.trim().toLowerCase();
const reason = process.argv[3]?.trim() || "Local CLI Super Admin bootstrap";

if (!targetEmail) {
  console.error("Usage: node scripts/bootstrap-super-admin.mjs <verified-email> [reason]");
  process.exit(1);
}

const envPath = path.join(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  console.error("Missing .env.local in project root.");
  process.exit(1);
}

const env = {};
for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].trim();
}

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
const bootstrapSecret = env.SUPER_ADMIN_BOOTSTRAP_SECRET;

if (!url || !serviceRoleKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env.local.");
  process.exit(1);
}

if (
  !bootstrapSecret ||
  bootstrapSecret.includes("replace-with") ||
  bootstrapSecret.length < 24
) {
  console.error(
    "SUPER_ADMIN_BOOTSTRAP_SECRET is missing or too weak in .env.local (must be >= 24 chars)."
  );
  process.exit(1);
}

const admin = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: usersPage, error: listErr } = await admin.auth.admin.listUsers({
  page: 1,
  perPage: 200,
});

if (listErr) {
  console.error("Failed to list Supabase Auth users:", listErr.message);
  process.exit(1);
}

const match = usersPage.users.find(
  (u) => (u.email || "").toLowerCase() === targetEmail
);

if (!match) {
  console.error(`No Supabase Auth user found for email: ${targetEmail}`);
  process.exit(1);
}

if (!match.email_confirmed_at) {
  console.error(
    `User ${targetEmail} has not confirmed their email yet. Verify email before bootstrapping.`
  );
  process.exit(1);
}

const { data, error } = await admin.rpc("bootstrap_super_admin", {
  p_target_user_id: match.id,
  p_reason: reason,
});

if (error) {
  console.error("Bootstrap rejected:", error.message);
  process.exit(1);
}

console.log("Super Admin bootstrap result:", JSON.stringify(data));
