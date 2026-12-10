-- RH MINDS — Phase 8 Migration 007: RLS Policies & Audit Triggers for All Phase 8 Tables

-- 1. Security-Definer Helpers
CREATE OR REPLACE FUNCTION public.get_my_membership_id(target_org_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.organization_memberships
  WHERE organization_id = target_org_id
    AND user_id = auth.uid()
    AND status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_participant(target_conv_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.conversation_participants cp
    JOIN public.organization_memberships om ON om.id = cp.membership_id
    WHERE cp.conversation_id = target_conv_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.get_my_membership_id(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_conversation_participant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_membership_id(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_participant(uuid) TO authenticated;

-- 2. Enable RLS on all Phase 8 tables
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leave_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_acknowledgements ENABLE ROW LEVEL SECURITY;

-- 3. Attendance Records RLS
CREATE POLICY "attendance_select_scoped"
  ON public.attendance_records FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
    OR public.is_manager_of_membership(membership_id)
  );

CREATE POLICY "attendance_insert_self_or_admin"
  ON public.attendance_records FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR (
      public.is_org_member(organization_id)
      AND membership_id = public.get_my_membership_id(organization_id)
    )
  );

CREATE POLICY "attendance_update_self_or_admin"
  ON public.attendance_records FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
  );

-- 4. Attendance Corrections RLS
CREATE POLICY "corrections_select_scoped"
  ON public.attendance_corrections FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
    OR public.is_manager_of_membership(membership_id)
  );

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

CREATE POLICY "corrections_update_manager_or_admin"
  ON public.attendance_corrections FOR UPDATE TO authenticated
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

-- 5. Leave Policies & Company Holidays RLS
CREATE POLICY "leave_policies_select_org"
  ON public.leave_policies FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organization_id));

CREATE POLICY "leave_policies_write_owner_or_super"
  ON public.leave_policies FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']));

CREATE POLICY "holidays_select_org"
  ON public.company_holidays FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.is_org_member(organization_id));

CREATE POLICY "holidays_write_owner_or_super"
  ON public.company_holidays FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']));

-- 6. Leave Balances & Adjustments RLS
CREATE POLICY "leave_balances_select_scoped"
  ON public.leave_balances FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
    OR public.is_manager_of_membership(membership_id)
  );

CREATE POLICY "leave_balances_write_manager_owner_super"
  ON public.leave_balances FOR ALL TO authenticated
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

CREATE POLICY "leave_adjustments_select_scoped"
  ON public.leave_adjustments FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
  );

CREATE POLICY "leave_adjustments_insert_owner_or_super"
  ON public.leave_adjustments FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
  );

-- 7. Leave Applications RLS
CREATE POLICY "leave_apps_select_scoped"
  ON public.leave_applications FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR membership_id = public.get_my_membership_id(organization_id)
    OR public.is_manager_of_membership(membership_id)
  );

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

-- 8. Messaging RLS
CREATE POLICY "conversations_select_participant_or_admin"
  ON public.conversations FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR public.is_conversation_participant(id)
  );

CREATE POLICY "conversations_insert_org_member"
  ON public.conversations FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_org_member(organization_id)
      AND created_by_membership_id = public.get_my_membership_id(organization_id)
    )
  );

CREATE POLICY "conversations_update_participant_or_admin"
  ON public.conversations FOR UPDATE TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR public.is_conversation_participant(id)
  );

CREATE POLICY "conv_participants_select"
  ON public.conversation_participants FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR public.is_conversation_participant(conversation_id)
  );

CREATE POLICY "conv_participants_insert"
  ON public.conversation_participants FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.is_org_member(organization_id)
  );

CREATE POLICY "conv_participants_delete"
  ON public.conversation_participants FOR DELETE TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_conversation_participant(conversation_id)
  );

CREATE POLICY "messages_select_participant_or_admin"
  ON public.messages FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR public.is_conversation_participant(conversation_id)
  );

CREATE POLICY "messages_insert_participant"
  ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_conversation_participant(conversation_id)
      AND sender_membership_id = public.get_my_membership_id(organization_id)
    )
  );

CREATE POLICY "message_reads_all_participant"
  ON public.message_reads FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_conversation_participant(
      (SELECT conversation_id FROM public.messages m WHERE m.id = message_id)
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR membership_id = public.get_my_membership_id(organization_id)
  );

-- 9. Announcements RLS
CREATE POLICY "announcements_select_scoped"
  ON public.announcements FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR (
      status = 'published'
      AND public.is_org_member(organization_id)
    )
  );

CREATE POLICY "announcements_write_owner_or_super"
  ON public.announcements FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']))
  WITH CHECK (public.is_super_admin() OR public.has_org_role(organization_id, ARRAY['owner_admin']));

CREATE POLICY "announcement_acks_select_scoped"
  ON public.announcement_acknowledgements FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin', 'manager'])
    OR membership_id = public.get_my_membership_id(organization_id)
  );

CREATE POLICY "announcement_acks_insert_self"
  ON public.announcement_acknowledgements FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR membership_id = public.get_my_membership_id(organization_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR membership_id = public.get_my_membership_id(organization_id)
  );

-- 10. Audit Triggers for Phase 8 Sensitive Events
CREATE OR REPLACE FUNCTION public.audit_phase8_events()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_TABLE_NAME = 'attendance_corrections' AND TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.audit_logs (actor_user_id, actor_role, organization_id, action, target_table, target_record_id, before_data, after_data, reason)
    VALUES (auth.uid(), 'manager_or_admin', NEW.organization_id, 'ATTENDANCE_CORRECTION_' || upper(NEW.status), 'attendance_corrections', NEW.id::text,
      jsonb_build_object('status', OLD.status), jsonb_build_object('status', NEW.status), NEW.decision_note);
  ELSIF (TG_TABLE_NAME = 'leave_applications' AND TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.audit_logs (actor_user_id, actor_role, organization_id, action, target_table, target_record_id, before_data, after_data, reason)
    VALUES (auth.uid(), 'manager_or_admin', NEW.organization_id, 'LEAVE_APPLICATION_' || upper(NEW.status), 'leave_applications', NEW.id::text,
      jsonb_build_object('status', OLD.status), jsonb_build_object('status', NEW.status), NEW.decision_note);
  ELSIF (TG_TABLE_NAME = 'announcements' AND TG_OP IN ('INSERT', 'UPDATE') AND NEW.status IN ('published', 'archived')) THEN
    INSERT INTO public.audit_logs (actor_user_id, actor_role, organization_id, action, target_table, target_record_id, after_data)
    VALUES (auth.uid(), 'owner_admin', NEW.organization_id, 'ANNOUNCEMENT_' || upper(NEW.status), 'announcements', NEW.id::text,
      jsonb_build_object('title', NEW.title, 'status', NEW.status, 'target_scope', NEW.target_scope));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_corrections ON public.attendance_corrections;
CREATE TRIGGER trg_audit_corrections
  AFTER UPDATE ON public.attendance_corrections
  FOR EACH ROW EXECUTE FUNCTION public.audit_phase8_events();

DROP TRIGGER IF EXISTS trg_audit_leave_apps ON public.leave_applications;
CREATE TRIGGER trg_audit_leave_apps
  AFTER UPDATE ON public.leave_applications
  FOR EACH ROW EXECUTE FUNCTION public.audit_phase8_events();

DROP TRIGGER IF EXISTS trg_audit_announcements ON public.announcements;
CREATE TRIGGER trg_audit_announcements
  AFTER INSERT OR UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.audit_phase8_events();
