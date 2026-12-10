-- RH MINDS — Phase 7 Migration 003: Super Admin Bootstrap & Automatic Audit Triggers

-- 1. Controlled Audit Log Writer
CREATE OR REPLACE FUNCTION public.write_audit_log(
  p_actor_user_id uuid,
  p_actor_role text,
  p_organization_id uuid,
  p_action text,
  p_target_table text,
  p_target_record_id text,
  p_before_data jsonb DEFAULT NULL,
  p_after_data jsonb DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log_id uuid;
BEGIN
  INSERT INTO public.audit_logs (
    actor_user_id,
    actor_role,
    organization_id,
    action,
    target_table,
    target_record_id,
    before_data,
    after_data,
    reason
  )
  VALUES (
    p_actor_user_id,
    p_actor_role,
    p_organization_id,
    p_action,
    p_target_table,
    p_target_record_id,
    p_before_data,
    p_after_data,
    p_reason
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

REVOKE ALL ON FUNCTION public.write_audit_log(uuid, text, uuid, text, text, text, jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.write_audit_log(uuid, text, uuid, text, text, text, jsonb, jsonb, text) TO service_role;

-- 2. Idempotent, Single-Bootstrap Super Admin Provisioning Function
-- Callable ONLY by service_role (never by anon or authenticated clients).
CREATE OR REPLACE FUNCTION public.bootstrap_super_admin(
  p_target_user_id uuid,
  p_reason text DEFAULT 'Initial platform Super Admin bootstrap'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_super uuid;
  v_profile_exists boolean;
BEGIN
  -- Verify target user exists in profiles
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = p_target_user_id
  ) INTO v_profile_exists;

  IF NOT v_profile_exists THEN
    RAISE EXCEPTION 'Target user % does not exist in public.profiles.', p_target_user_id;
  END IF;

  -- Check if this user is already an active Super Admin (idempotent)
  IF EXISTS (
    SELECT 1 FROM public.platform_roles
    WHERE user_id = p_target_user_id
      AND role = 'super_admin'
      AND is_active = true
  ) THEN
    RETURN jsonb_build_object(
      'status', 'already_provisioned',
      'user_id', p_target_user_id
    );
  END IF;

  -- Prevent unauthorized repeat bootstrap if another active Super Admin exists
  SELECT user_id INTO v_existing_super
  FROM public.platform_roles
  WHERE role = 'super_admin'
    AND is_active = true
  LIMIT 1;

  IF v_existing_super IS NOT NULL THEN
    RAISE EXCEPTION 'Initial Super Admin already provisioned (%). Repeat bootstrap is blocked.', v_existing_super;
  END IF;

  INSERT INTO public.platform_roles (user_id, role, is_active, provisioned_by)
  VALUES (p_target_user_id, 'super_admin', true, p_target_user_id)
  ON CONFLICT (user_id, role) DO UPDATE
    SET is_active = true,
        provisioned_at = now();

  PERFORM public.write_audit_log(
    p_target_user_id,
    'system_bootstrap',
    NULL,
    'SUPER_ADMIN_PROVISIONED',
    'platform_roles',
    p_target_user_id::text,
    NULL,
    jsonb_build_object('role', 'super_admin', 'is_active', true),
    p_reason
  );

  RETURN jsonb_build_object(
    'status', 'provisioned',
    'user_id', p_target_user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.bootstrap_super_admin(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bootstrap_super_admin(uuid, text) TO service_role;

-- 3. Automatic Audit Triggers for Sensitive Changes
CREATE OR REPLACE FUNCTION public.audit_membership_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'UPDATE') THEN
    IF (OLD.role_code IS DISTINCT FROM NEW.role_code OR OLD.status IS DISTINCT FROM NEW.status) THEN
      INSERT INTO public.audit_logs (
        actor_user_id, actor_role, organization_id, action, target_table, target_record_id, before_data, after_data
      ) VALUES (
        auth.uid(),
        CASE WHEN public.is_super_admin() THEN 'super_admin' ELSE 'owner_admin' END,
        NEW.organization_id,
        CASE
          WHEN OLD.status IS DISTINCT FROM NEW.status THEN 'MEMBERSHIP_STATUS_CHANGED'
          ELSE 'MEMBERSHIP_ROLE_CHANGED'
        END,
        'organization_memberships',
        NEW.id::text,
        jsonb_build_object('role_code', OLD.role_code, 'status', OLD.status),
        jsonb_build_object('role_code', NEW.role_code, 'status', NEW.status)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_membership_changes ON public.organization_memberships;
CREATE TRIGGER trg_audit_membership_changes
  AFTER UPDATE ON public.organization_memberships
  FOR EACH ROW EXECUTE FUNCTION public.audit_membership_changes();

CREATE OR REPLACE FUNCTION public.audit_organization_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT') THEN
    INSERT INTO public.audit_logs (
      actor_user_id, actor_role, organization_id, action, target_table, target_record_id, after_data
    ) VALUES (
      auth.uid(), 'super_admin', NEW.id, 'ORGANIZATION_CREATED', 'organizations', NEW.id::text,
      jsonb_build_object('name', NEW.name, 'slug', NEW.slug, 'status', NEW.status)
    );
  ELSIF (TG_OP = 'UPDATE' AND (OLD.status IS DISTINCT FROM NEW.status OR OLD.name IS DISTINCT FROM NEW.name)) THEN
    INSERT INTO public.audit_logs (
      actor_user_id, actor_role, organization_id, action, target_table, target_record_id, before_data, after_data
    ) VALUES (
      auth.uid(),
      CASE WHEN public.is_super_admin() THEN 'super_admin' ELSE 'owner_admin' END,
      NEW.id,
      'ORGANIZATION_UPDATED',
      'organizations',
      NEW.id::text,
      jsonb_build_object('name', OLD.name, 'status', OLD.status),
      jsonb_build_object('name', NEW.name, 'status', NEW.status)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_organization_changes ON public.organizations;
CREATE TRIGGER trg_audit_organization_changes
  AFTER INSERT OR UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.audit_organization_changes();
