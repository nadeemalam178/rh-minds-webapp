-- RH MINDS — Phase 8 Migration 008: Tighten Leave & Correction RLS (Prevent Self-Approval)

DROP POLICY IF EXISTS "leave_apps_insert_self" ON public.leave_applications;
CREATE POLICY "leave_apps_insert_self"
  ON public.leave_applications FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_org_member(organization_id)
      AND membership_id = public.get_my_membership_id(organization_id)
      AND status = 'pending'
    )
  );

DROP POLICY IF EXISTS "leave_apps_update_scoped" ON public.leave_applications;
DROP POLICY IF EXISTS "leave_apps_update_manager_or_admin" ON public.leave_applications;
CREATE POLICY "leave_apps_update_manager_or_admin"
  ON public.leave_applications FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR public.is_manager_of_membership(membership_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR public.is_manager_of_membership(membership_id)
  );

DROP POLICY IF EXISTS "leave_apps_cancel_self" ON public.leave_applications;
CREATE POLICY "leave_apps_cancel_self"
  ON public.leave_applications FOR UPDATE TO authenticated
  USING (
    membership_id = public.get_my_membership_id(organization_id)
    AND status IN ('pending', 'approved', 'info_requested')
  )
  WITH CHECK (
    membership_id = public.get_my_membership_id(organization_id)
    AND status = 'cancelled'
  );

DROP POLICY IF EXISTS "corrections_insert_self" ON public.attendance_corrections;
CREATE POLICY "corrections_insert_self"
  ON public.attendance_corrections FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_org_member(organization_id)
      AND membership_id = public.get_my_membership_id(organization_id)
      AND status = 'pending'
    )
  );
