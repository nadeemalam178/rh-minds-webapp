export interface SupabasePublicConfig {
  configured: boolean;
  url: string;
  anonKey: string;
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  const isPlaceholder =
    !url ||
    !anonKey ||
    url.includes("your-project-ref") ||
    anonKey.includes("your-supabase-anon-key");

  return {
    configured: !isPlaceholder,
    url,
    anonKey,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabasePublicConfig().configured;
}

export function isDemoMode(): boolean {
  return process.env.NEXT_PUBLIC_DEMO_MODE === "true";
}

/**
 * Server-only helper. Throws if called in a browser bundle.
 */
export function getSupabaseServerAdminConfig(): {
  url: string;
  serviceRoleKey: string;
} {
  if (typeof window !== "undefined") {
    throw new Error(
      "SECURITY VIOLATION: Server admin config cannot be accessed in browser code."
    );
  }

  const { configured, url } = getSupabasePublicConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  if (
    !configured ||
    !serviceRoleKey ||
    serviceRoleKey.includes("your-supabase-service-role-key")
  ) {
    throw new Error(
      "Supabase server admin credentials are not configured in .env.local."
    );
  }

  return { url, serviceRoleKey };
}
