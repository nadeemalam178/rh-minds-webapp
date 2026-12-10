"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/lib/supabase/env";

export function createSupabaseBrowserClient() {
  const { configured, url, anonKey } = getSupabasePublicConfig();
  if (!configured) {
    return null;
  }
  return createBrowserClient(url, anonKey);
}
