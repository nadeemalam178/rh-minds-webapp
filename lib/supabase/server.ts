import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import {
  getSupabasePublicConfig,
  getSupabaseServerAdminConfig,
} from "@/lib/supabase/env";

export async function createSupabaseServerClient() {
  const { configured, url, anonKey } = getSupabasePublicConfig();
  if (!configured) {
    return null;
  }

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where cookie mutation is a no-op
        }
      },
    },
  });
}

/**
 * Server-only privileged client using SUPABASE_SERVICE_ROLE_KEY.
 * Bypasses RLS — use ONLY in controlled server-side provisioning/admin routes
 * after explicit authorization checks.
 */
export function createSupabaseAdminClient() {
  const { url, serviceRoleKey } = getSupabaseServerAdminConfig();
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
