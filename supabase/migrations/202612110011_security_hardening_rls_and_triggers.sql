-- RH MINDS — Security Hardening Migration 011
-- Tightens RLS policies, security-definer helpers, storage scoping, and DB integrity triggers
-- while preserving 100% compatibility with existing application workflows.

-- ============================================================================
-- 1. Harden Security-Definer Helper Functions (enforce active profile & org)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_membership_id(target_org_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT om.id
  FROM public.organization_memberships om
  JOIN public.profiles p ON p.id = om.user_id
  JOIN public.organizations o ON o.id = om.organization_id
  WHERE om.organization_id = target_org_id
    AND om.user_id = auth.uid()
    AND om.status = 'active'
    AND p.status = 'active'
    AND o.status = 'active'
  LIMIT 1;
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
    JOIN public.profiles p ON p.id = mgr.user_id
    JOIN public.organizations o ON o.id = mgr.organization_id
    WHERE target.id = target_membership_id
      AND target.organization_id = mgr.organization_id
      AND mgr.user_id = auth.uid()
      AND mgr.status = 'active'
      AND p.status = 'active'
      AND o.status = 'active'
  );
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
    JOIN public.conversations c ON c.id = cp.conversation_id
    JOIN public.organization_memberships om ON om.id = cp.membership_id
    JOIN public.profiles p ON p.id = om.user_id
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE cp.conversation_id = target_conv_id
      AND c.organization_id = om.organization_id
      AND cp.organization_id = om.organization_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.status = 'active'
      AND o.status = 'active'
  );
$$;

-- ============================================================================
-- 2. Prevent Self-Reactivation / Email Tampering on public.profiles
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_profile_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / server migrations (auth.uid() IS NULL) and active Super Admins
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Only Platform Super Admins may change account status.';
  END IF;

  IF NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Profile email cannot be modified directly.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_sensitive_columns();

-- ============================================================================
-- 3. Prevent Owner Admin Tampering with Protected Organization Columns
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_organization_sensitive_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow service_role / server migrations (auth.uid() IS NULL) and active Super Admins
  IF auth.uid() IS NULL OR public.is_super_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.slug IS DISTINCT FROM OLD.slug
     OR NEW.is_first_party IS DISTINCT FROM OLD.is_first_party
     OR NEW.metadata IS DISTINCT FROM OLD.metadata
  THEN
    RAISE EXCEPTION 'Only Platform Super Admins may modify organization status, plan, slug, or metadata.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_organization_sensitive_columns ON public.organizations;
CREATE TRIGGER trg_guard_organization_sensitive_columns
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.guard_organization_sensitive_columns();

-- ============================================================================
-- 4. Fix Arbitrary Conversation Infiltration (conv_participants_insert)
-- ============================================================================

DROP POLICY IF EXISTS "conv_participants_insert" ON public.conversation_participants;
CREATE POLICY "conv_participants_insert"
  ON public.conversation_participants FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_org_member(organization_id)
      -- Target participant must be an active member of the same organization
      AND EXISTS (
        SELECT 1
        FROM public.organization_memberships target_om
        WHERE target_om.id = membership_id
          AND target_om.organization_id = conversation_participants.organization_id
          AND target_om.status = 'active'
      )
      -- Conversation must belong to the same organization AND caller must be creator or existing group participant
      AND EXISTS (
        SELECT 1
        FROM public.conversations c
        WHERE c.id = conversation_id
          AND c.organization_id = conversation_participants.organization_id
          AND (
            c.created_by_membership_id = public.get_my_membership_id(conversation_participants.organization_id)
            OR (
              c.type = 'group'
              AND public.is_conversation_participant(c.id)
            )
          )
      )
    )
  );

-- ============================================================================
-- 5. Prevent Attendance Record Falsification by Regular Employees
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_attendance_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_today date := (v_now AT TIME ZONE 'UTC')::date;
BEGIN
  -- Allow service_role, Super Admins, and Organization Owner Admins
  IF auth.uid() IS NULL
     OR public.is_super_admin()
     OR public.has_org_role(NEW.organization_id, ARRAY['owner_admin'])
  THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Allow +/- 1 day window around UTC date to support all client timezones (e.g., IST +05:30)
    IF NEW.date_key < (v_today - 1) OR NEW.date_key > (v_today + 1) THEN
      RAISE EXCEPTION 'Cannot backdate or predate attendance check-in records.';
    END IF;

    -- Stamp authoritative server check-in time and prevent forged pre-completed records
    NEW.check_in_at := v_now;
    NEW.check_out_at := NULL;
    NEW.check_out_gps := NULL;
    NEW.elapsed_minutes := 0;
    IF NEW.status NOT IN ('active', 'late') THEN
      NEW.status := CASE WHEN NEW.is_late THEN 'late' ELSE 'active' END;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Completed attendance records are immutable to employees (use attendance_corrections)
    IF OLD.check_out_at IS NOT NULL THEN
      RAISE EXCEPTION 'Completed attendance records cannot be modified directly. Submit an attendance correction request.';
    END IF;

    -- Prevent tampering with original check-in fields
    IF NEW.date_key IS DISTINCT FROM OLD.date_key
       OR NEW.membership_id IS DISTINCT FROM OLD.membership_id
       OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
       OR NEW.work_mode IS DISTINCT FROM OLD.work_mode
       OR NEW.is_late IS DISTINCT FROM OLD.is_late
       OR NEW.check_in_gps IS DISTINCT FROM OLD.check_in_gps
    THEN
      RAISE EXCEPTION 'Original check-in metadata cannot be altered directly.';
    END IF;

    NEW.check_in_at := OLD.check_in_at;

    -- Authoritative server-side checkout timestamp and duration
    IF NEW.check_out_at IS NOT NULL THEN
      NEW.check_out_at := v_now;
      NEW.elapsed_minutes := GREATEST(
        0,
        floor(extract(epoch FROM (v_now - COALESCE(OLD.check_in_at, v_now))) / 60)::integer
      );
      -- Prevent clearing late flag on checkout
      IF OLD.is_late = true AND NEW.status = 'present' THEN
        NEW.status := 'late';
      END IF;
    END IF;

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_attendance_integrity ON public.attendance_records;
CREATE TRIGGER trg_guard_attendance_integrity
  BEFORE INSERT OR UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.guard_attendance_integrity();

-- ============================================================================
-- 6. Restrict Self-Inserted Leave Adjustments to Legitimate Cancellations
-- ============================================================================

DROP POLICY IF EXISTS "leave_adjustments_insert_owner_or_super" ON public.leave_adjustments;
CREATE POLICY "leave_adjustments_insert_owner_or_super"
  ON public.leave_adjustments FOR INSERT TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.has_org_role(organization_id, ARRAY['owner_admin'])
    OR (
      membership_id = public.get_my_membership_id(organization_id)
      AND reason LIKE 'Restored % from cancelled leave %'
      AND EXISTS (
        SELECT 1
        FROM public.leave_applications la
        WHERE la.organization_id = leave_adjustments.organization_id
          AND la.membership_id = leave_adjustments.membership_id
          AND la.leave_code = leave_adjustments.leave_code
          AND la.days = leave_adjustments.delta
          AND la.status = 'cancelled'
      )
    )
  );

-- ============================================================================
-- 7. Enforce Same-Organization Foreign Key Integrity on Memberships & Teams
-- ============================================================================

CREATE OR REPLACE FUNCTION public.guard_membership_org_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.department_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.departments d
      WHERE d.id = NEW.department_id AND d.organization_id = NEW.organization_id
    ) THEN
      RAISE EXCEPTION 'Department does not belong to the target organization.';
    END IF;
  END IF;

  IF NEW.team_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.teams t
      WHERE t.id = NEW.team_id AND t.organization_id = NEW.organization_id
    ) THEN
      RAISE EXCEPTION 'Team does not belong to the target organization.';
    END IF;
  END IF;

  IF NEW.manager_membership_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.organization_memberships mgr
      WHERE mgr.id = NEW.manager_membership_id AND mgr.organization_id = NEW.organization_id
    ) THEN
      RAISE EXCEPTION 'Reporting manager does not belong to the target organization.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_membership_org_integrity ON public.organization_memberships;
CREATE TRIGGER trg_guard_membership_org_integrity
  BEFORE INSERT OR UPDATE ON public.organization_memberships
  FOR EACH ROW EXECUTE FUNCTION public.guard_membership_org_integrity();

CREATE OR REPLACE FUNCTION public.guard_team_member_org_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.teams t
    WHERE t.id = NEW.team_id AND t.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Team does not belong to the target organization.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.organization_memberships om
    WHERE om.id = NEW.membership_id AND om.organization_id = NEW.organization_id
  ) THEN
    RAISE EXCEPTION 'Member does not belong to the target organization.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_team_member_org_integrity ON public.team_members;
CREATE TRIGGER trg_guard_team_member_org_integrity
  BEFORE INSERT OR UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_team_member_org_integrity();

-- ============================================================================
-- 8. Scope Private Storage Attachments by Owner / Manager / Conversation
-- ============================================================================

DROP POLICY IF EXISTS "attachments_org_read" ON storage.objects;
CREATE POLICY "attachments_org_read"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'attachments'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
        AND (
          public.has_org_role(((storage.foldername(name))[1])::uuid, ARRAY['owner_admin'])
          OR (
            (storage.foldername(name))[2] = 'leave'
            AND (storage.foldername(name))[3] ~ '^[0-9a-fA-F-]{36}$'
            AND (
              ((storage.foldername(name))[3])::uuid = public.get_my_membership_id(((storage.foldername(name))[1])::uuid)
              OR public.is_manager_of_membership(((storage.foldername(name))[3])::uuid)
            )
          )
          OR (
            (storage.foldername(name))[2] = 'messages'
            AND (storage.foldername(name))[3] ~ '^[0-9a-fA-F-]{36}$'
            AND public.is_conversation_participant(((storage.foldername(name))[3])::uuid)
          )
        )
      )
    )
  );

DROP POLICY IF EXISTS "attachments_org_insert" ON storage.objects;
CREATE POLICY "attachments_org_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'attachments'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
        AND public.is_org_member(((storage.foldername(name))[1])::uuid)
        AND (
          public.has_org_role(((storage.foldername(name))[1])::uuid, ARRAY['owner_admin'])
          OR (
            (storage.foldername(name))[2] = 'leave'
            AND (storage.foldername(name))[3] ~ '^[0-9a-fA-F-]{36}$'
            AND ((storage.foldername(name))[3])::uuid = public.get_my_membership_id(((storage.foldername(name))[1])::uuid)
          )
          OR (
            (storage.foldername(name))[2] = 'messages'
            AND (storage.foldername(name))[3] ~ '^[0-9a-fA-F-]{36}$'
            AND public.is_conversation_participant(((storage.foldername(name))[3])::uuid)
          )
        )
      )
    )
  );
