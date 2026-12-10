import { createSupabaseServerClient } from "@/lib/supabase/server";

export type PlatformRoleName = "super_admin";
export type OrganizationRoleName = "owner_admin" | "manager" | "employee";

export interface ServerAuthContext {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  isSuperAdmin: boolean;
  organizationId: string | null;
  organizationRole: OrganizationRoleName | null;
  accountStatus: "active" | "suspended" | "deactivated" | null;
  permissions: string[];
}

/**
 * Authoritative server-side identity & role resolver.
 * Never trusts client-supplied roles or user-editable auth metadata.
 */
export async function getServerAuthContext(): Promise<ServerAuthContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      authenticated: false,
      userId: null,
      email: null,
      isSuperAdmin: false,
      organizationId: null,
      organizationRole: null,
      accountStatus: null,
      permissions: [],
    };
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      authenticated: false,
      userId: null,
      email: null,
      isSuperAdmin: false,
      organizationId: null,
      organizationRole: null,
      accountStatus: null,
      permissions: [],
    };
  }

  // 1. Check independent platform_roles table for super_admin
  const { data: platformRoleRow } = await supabase
    .from("platform_roles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .eq("role", "super_admin")
    .eq("is_active", true)
    .maybeSingle();

  const isSuperAdmin = Boolean(platformRoleRow);

  // 2. Check profile status
  const { data: profileRow } = await supabase
    .from("profiles")
    .select("status")
    .eq("id", user.id)
    .maybeSingle();

  const accountStatus =
    (profileRow?.status as "active" | "suspended" | "deactivated" | null) ??
    "active";

  // 3. Check primary active organization membership + active organization status
  const { data: membershipRow } = await supabase
    .from("organization_memberships")
    .select("organization_id, role_code, status, organizations!inner(status)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .eq("organizations.status", "active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  const organizationId = membershipRow?.organization_id ?? null;
  const organizationRole =
    (membershipRow?.role_code as OrganizationRoleName | null) ?? null;

  // 4. Resolve permissions from role_permissions
  let permissions: string[] = [];
  if (organizationRole) {
    const { data: permRows } = await supabase
      .from("role_permissions")
      .select("permission_code")
      .eq("role_code", organizationRole);
    permissions = (permRows ?? []).map((p) => p.permission_code);
  }

  return {
    authenticated: true,
    userId: user.id,
    email: user.email ?? null,
    isSuperAdmin,
    organizationId,
    organizationRole,
    accountStatus,
    permissions,
  };
}

export async function requireSuperAdmin(): Promise<
  | { ok: true; ctx: ServerAuthContext }
  | { ok: false; status: 401 | 403; error: string }
> {
  const ctx = await getServerAuthContext();
  if (!ctx.authenticated || !ctx.userId) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (ctx.accountStatus !== "active") {
    return { ok: false, status: 403, error: "Account is not active." };
  }
  if (!ctx.isSuperAdmin) {
    return {
      ok: false,
      status: 403,
      error: "Platform Super Admin privileges required.",
    };
  }
  return { ok: true, ctx };
}

export async function requireOrganizationRole(
  allowedRoles: OrganizationRoleName[]
): Promise<
  | { ok: true; ctx: ServerAuthContext }
  | { ok: false; status: 401 | 403; error: string }
> {
  const ctx = await getServerAuthContext();
  if (!ctx.authenticated || !ctx.userId) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  if (ctx.accountStatus !== "active") {
    return { ok: false, status: 403, error: "Account is not active." };
  }
  if (ctx.isSuperAdmin) {
    return { ok: true, ctx };
  }
  if (
    !ctx.organizationId ||
    !ctx.organizationRole ||
    !allowedRoles.includes(ctx.organizationRole)
  ) {
    return {
      ok: false,
      status: 403,
      error: "Insufficient organization permissions.",
    };
  }
  return { ok: true, ctx };
}
