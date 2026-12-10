# RH MINDS — Security & Row Level Security (RLS)

## Core Security Principles
1. **Zero Client Trust**: Client-supplied roles or editable `user_metadata` are never trusted. Server routes call `getServerAuthContext()` (`supabase.auth.getUser()` + database role lookup).
2. **Service Role Isolation**: `SUPABASE_SERVICE_ROLE_KEY` is accessed only in `lib/supabase/server.ts` (`getSupabaseServerAdminConfig()`), which throws if invoked in a browser context.
3. **RLS Enabled Everywhere**: Every table in `202612080001_core_multi_tenant_schema.sql` has RLS enabled in `202612080002_rls_and_security_functions.sql`.

## Role Boundaries
- **Employee**: Reads own profile and active colleagues/departments/teams within their `organization_id`. Cannot access other organizations or modify administrative records.
- **Manager**: Reads organization-scoped directory and direct-report relationships (`is_manager_of_membership()`). Cannot modify organization settings or elevate roles.
- **Owner Admin**: Manages employees, departments, teams, and settings strictly within their own `organization_id`. Cannot access other organizations or write to `platform_roles`.
- **Super Admin**: Enforced via `public.is_super_admin()` checking `platform_roles`. Independent of organization membership.

## Security-Definer Functions
All `SECURITY DEFINER` helpers (`is_super_admin`, `is_org_member`, `has_org_role`, `is_manager_of_membership`, `bootstrap_super_admin`, `write_audit_log`) pin `SET search_path = public` and revoke `PUBLIC` execution.
