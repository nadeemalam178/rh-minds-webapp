-- RH MINDS — Phase 7 Migration 002: Row Level Security & Security-Definer Helpers

-- 1. Security-Definer Helper Functions (fixed search_path, minimal exposure)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_roles pr
    JOIN public.profiles p ON p.id = pr.user_id
    WHERE pr.user_id = auth.uid()
      AND pr.role = 'super_admin'
      AND pr.is_active = true
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(target_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships om
    JOIN public.profiles p ON p.id = om.user_id
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_org_role(target_org_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships om
    JOIN public.profiles p ON p.id = om.user_id
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.status = 'active'
      AND om.role_code = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.is_manager_of_membership(target_membership_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_memberships target
    JOIN public.organization_memberships mgr ON mgr.id = target.manager_membership_id
    WHERE target.id = target_membership_id
      AND mgr.user_id = auth.uid()
      AND mgr.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_org_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_org_role(uuid, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_manager_of_membership(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_org_role(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_manager_of_membership(uuid) TO authenticated;

-- 2. Enable RLS on all tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 3. Platform Roles Policies (NO client INSERT/UPDATE/DELETE — backend/service_role only)
CREATE POLICY "platform_roles_select_self_or_super"
  ON public.platform_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

-- 4. Organizations Policies
CREATE POLICY "orgs_select_member_or_super"
  ON public.organizations FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(id));

CREATE POLICY "orgs_insert_super_only"
  ON public.organizations FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

CREATE POLICY "orgs_update_owner_or_super"
  ON public.organizations FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(id, ARRAY['owner_admin']));

CREATE POLICY "orgs_delete_super_only"
  ON public.organizations FOR DELETE TO authenticated
  USING (public.is_super_admin());

-- 5. Profiles Policies
CREATE POLICY "profiles_select_self_same_org_or_super"
  ON public.profiles FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1
      FROM public.organization_memberships my_om
      JOIN public.organization_memberships their_om
        ON their_om.organization_id = my_om.organization_id
      WHERE my_om.user_id = auth.uid()
        AND my_om.status = 'active'
        AND their_om.user_id = profiles.id
    )
  );

CREATE POLICY "profiles_update_self_or_super"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

-- 6. Role & Permission Catalogs (Read-only for authenticated)
CREATE POLICY "org_roles_read" ON public.organization_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "permissions_read" ON public.permissions FOR SELECT TO authenticated USING (true);
CREATE POLICY "role_permissions_read" ON public.role_permissions FOR SELECT TO authenticated USING (true);

-- 7. Organization Memberships Policies
CREATE POLICY "memberships_select_org_scoped"
  ON public.organization_memberships FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.has_org_role(organization_id, ARRAY['owner_admin', 'manager', 'employee'])
  );

CREATE POLICY "memberships_insert_owner_or_super"
  ON public.organization_memberships FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
  );

CREATE POLICY "memberships_update_owner_or_super"
  ON public.organization_memberships FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
  );

CREATE POLICY "memberships_delete_super_only"
  ON public.organization_memberships FOR DELETE TO authenticated
  USING (public.is_super_admin());

-- 8. Departments, Teams & Team Members Policies
CREATE POLICY "departments_select_org"
  ON public.departments FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organization_id));

CREATE POLICY "departments_write_owner_or_super"
  ON public.departments FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']));

CREATE POLICY "teams_select_org"
  ON public.teams FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organization_id));

CREATE POLICY "teams_write_owner_or_super"
  ON public.teams FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']));

CREATE POLICY "team_members_select_org"
  ON public.team_members FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organization_id));

CREATE POLICY "team_members_write_owner_or_super"
  ON public.team_members FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']));

-- 9. Audit Logs Policies (Append-only: NO client UPDATE or DELETE)
CREATE POLICY "audit_logs_select_super_or_owner_own_org"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (
      organization_id IS NOT NULL
      AND public.has_org_role(organization_id, ARRAY['owner_admin'])
    )
  );
