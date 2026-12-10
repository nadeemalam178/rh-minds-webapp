#!/usr/bin/env node
/**
 * RH MINDS — Non-Destructive Production Data Hygiene & Pre-Deployment Release Guard
 *
 * Read-only verification script:
 * 1. Fails if NEXT_PUBLIC_DEMO_MODE=true or required Supabase env vars are missing/placeholders.
 * 2. Fails if production UI/auth code references demo credentials or demo auth providers.
 * 3. Fails if client bundle chunks contain server-only secret names.
 * 4. Inspects live Supabase tables (without modifying or deleting any data) and fails
 *    if leftover test organizations, demo/test profiles, or test artifacts are detected.
 */

import fs from "fs";
import path from "path";
import { createRequire } from "module";

const rootDir = process.cwd();
const require = createRequire(path.resolve(rootDir, "package.json"));
const { createClient } = require("@supabase/supabase-js");

function loadEnv() {
  const env = { ...process.env };
  const envPath = path.resolve(rootDir, ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const val = trimmed
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (!(key in env)) env[key] = val;
    }
  }
  return env;
}

function walkFiles(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

async function main() {
  const failures = [];
  const env = loadEnv();

  // 1. Environment & Demo-Mode Gate
  if (String(env.NEXT_PUBLIC_DEMO_MODE).toLowerCase() === "true") {
    failures.push("NEXT_PUBLIC_DEMO_MODE is set to 'true'; must be 'false' for production.");
  }

  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  if (!url || url.includes("your-project-ref")) {
    failures.push("NEXT_PUBLIC_SUPABASE_URL is missing or placeholder.");
  }
  if (!anonKey || anonKey.includes("your-supabase-anon-key")) {
    failures.push("NEXT_PUBLIC_SUPABASE_ANON_KEY is missing or placeholder.");
  }
  if (!serviceKey || serviceKey.includes("your-service-role")) {
    failures.push("SUPABASE_SERVICE_ROLE_KEY is missing or placeholder.");
  }

  // 2. Production Source Scan for Demo Credentials / Providers
  const forbiddenPatterns = [
    /employee@rhminds\.demo/i,
    /manager@rhminds\.demo/i,
    /admin@rhminds\.demo/i,
    /\bdemo1234\b/,
    /\bDEMO_USERS\b/,
    /\bDEMO_CARDS\b/,
    /Demo Role Switcher/,
    /getEmployeeDashboardData/,
    /getOwnerAdminDashboardData/,
  ];

  const sourceFiles = [
    ...walkFiles(path.join(rootDir, "app"), [".ts", ".tsx"]),
    ...walkFiles(path.join(rootDir, "components"), [".ts", ".tsx"]),
    ...walkFiles(path.join(rootDir, "lib", "supabase"), [".ts", ".tsx"]),
  ];

  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const pattern of forbiddenPatterns) {
      if (pattern.test(content)) {
        failures.push(
          `Forbidden demo pattern ${pattern} found in ${path.relative(rootDir, file)}`
        );
      }
    }
  }

  // 3. Client Bundle Secret Scan (if .next/static/chunks exists)
  const chunkDir = path.join(rootDir, ".next", "static", "chunks");
  if (fs.existsSync(chunkDir)) {
    const chunkFiles = walkFiles(chunkDir, [".js"]);
    for (const file of chunkFiles) {
      const content = fs.readFileSync(file, "utf8");
      if (
        content.includes("SUPABASE_SERVICE_ROLE_KEY") ||
        content.includes("SUPER_ADMIN_BOOTSTRAP_SECRET")
      ) {
        failures.push(
          `Server secret identifier leaked in client chunk ${path.relative(rootDir, file)}`
        );
      }
    }
  }

  // 4. Non-Destructive Live Database Hygiene Audit
  if (url && serviceKey) {
    const admin = createClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const [orgsRes, profilesRes, rhAttRes, rhLeaveRes, rhMsgRes, rhAnnRes] =
      await Promise.all([
        admin
          .from("organizations")
          .select("id, name, slug, status, is_first_party, created_at")
          .order("created_at"),
        admin.from("profiles").select("id, email, full_name, status"),
        admin
          .from("attendance_records")
          .select("id, date_key")
          .eq("organization_id", "74a4c877-e70d-4403-a85a-5a241fed99ad"),
        admin
          .from("leave_applications")
          .select("id, application_code, reason")
          .eq("organization_id", "74a4c877-e70d-4403-a85a-5a241fed99ad"),
        admin
          .from("messages")
          .select("id, body")
          .eq("organization_id", "74a4c877-e70d-4403-a85a-5a241fed99ad"),
        admin
          .from("announcements")
          .select("id, title")
          .eq("organization_id", "74a4c877-e70d-4403-a85a-5a241fed99ad"),
      ]);

    if (orgsRes.error) {
      failures.push(`Failed to query organizations: ${orgsRes.error.message}`);
    } else {
      const orgs = orgsRes.data ?? [];
      const rhMinds = orgs.find(
        (o) =>
          o.id === "74a4c877-e70d-4403-a85a-5a241fed99ad" &&
          o.slug === "rh-minds"
      );
      if (!rhMinds || rhMinds.status !== "active" || !rhMinds.is_first_party) {
        failures.push(
          "First-party RH MINDS organization (74a4c877-e70d-4403-a85a-5a241fed99ad) is missing, inactive, or not marked is_first_party=true."
        );
      }

      const suspectOrgs = orgs.filter(
        (o) =>
          /^(test-org|e2e-test-org|cust-b|p9-test-org)/i.test(o.slug) ||
          /^(Test Org|E2E Test Org|Phase9 Test Org|Customer B)/i.test(o.name)
      );
      if (suspectOrgs.length > 0) {
        failures.push(
          `Found ${suspectOrgs.length} leftover test organization(s): ${JSON.stringify(
            suspectOrgs.map((o) => ({ id: o.id, name: o.name, slug: o.slug }))
          )}`
        );
      }
    }

    if (profilesRes.error) {
      failures.push(`Failed to query profiles: ${profilesRes.error.message}`);
    } else {
      const suspectProfiles = (profilesRes.data ?? []).filter((p) =>
        /(@rhminds\.demo$|@rhminds\.test$|@customer\.test$)/i.test(p.email || "")
      );
      if (suspectProfiles.length > 0) {
        failures.push(
          `Found ${suspectProfiles.length} leftover demo/test profile(s): ${JSON.stringify(
            suspectProfiles.map((p) => ({ id: p.id, email: p.email }))
          )}`
        );
      }
    }

    const suspectLeaves = (rhLeaveRes.data ?? []).filter((l) =>
      /^LV-E2E-|^LV-TEST-/i.test(l.application_code || "")
    );
    const suspectMsgs = (rhMsgRes.data ?? []).filter((m) =>
      /E2E message with attachment/i.test(m.body || "")
    );
    const suspectAnns = (rhAnnRes.data ?? []).filter((a) =>
      /^Policy Update \d+/i.test(a.title || "")
    );

    if (suspectLeaves.length > 0 || suspectMsgs.length > 0 || suspectAnns.length > 0) {
      failures.push(
        `Found leftover test artifacts in RH MINDS org: leaves=${suspectLeaves.length}, messages=${suspectMsgs.length}, announcements=${suspectAnns.length}`
      );
    }

    console.log(
      JSON.stringify(
        {
          organizationsCount: (orgsRes.data ?? []).length,
          organizations: (orgsRes.data ?? []).map((o) => ({
            id: o.id,
            name: o.name,
            slug: o.slug,
            is_first_party: o.is_first_party,
          })),
          profilesCount: (profilesRes.data ?? []).length,
          rhMindsRecordCounts: {
            attendance: (rhAttRes.data ?? []).length,
            leaves: (rhLeaveRes.data ?? []).length,
            messages: (rhMsgRes.data ?? []).length,
            announcements: (rhAnnRes.data ?? []).length,
          },
        },
        null,
        2
      )
    );
  }

  if (failures.length > 0) {
    console.error("RELEASE_GUARD_FAILED:");
    for (const f of failures) console.error(`- ${f}`);
    process.exit(1);
  }

  console.log("RELEASE_GUARD_PASSED");
}

main().catch((err) => {
  console.error("RELEASE_GUARD_ERROR:", err);
  process.exit(1);
});
