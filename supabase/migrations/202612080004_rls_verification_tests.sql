-- RH MINDS — Phase 7 Migration 004: Transactional RLS & Security Verification Script
-- Run in Supabase SQL Editor or `psql` to verify multi-tenant isolation and role boundaries.
-- Wrapped in BEGIN ... ROLLBACK so no test records persist.

BEGIN;

-- Create 2 isolated test organizations and 4 test users in auth.users -> profiles
INSERT INTO auth.users (id, email) VALUES
  ('11111111-1111-1111-1111-111111111111', 'super-test@rhminds.local'),
  ('22222222-2222-2222-2222-222222222222', 'owner-a@rhminds.local'),
  ('33333333-3333-3333-3333-333333333333', 'emp-a@rhminds.local'),
  ('44444444-4444-4444-4444-444444444444', 'owner-b@rhminds.local')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.organizations (id, name, slug) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Org Alpha', 'org-alpha'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Org Beta', 'org-beta');

-- Provision Super Admin using controlled function
SELECT public.bootstrap_super_admin('11111111-1111-1111-1111-111111111111', 'RLS verification test');

INSERT INTO public.organization_memberships (organization_id, user_id, role_code, employee_code) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'owner_admin', 'A-001'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'employee', 'A-002'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '44444444-4444-4444-4444-444444444444', 'owner_admin', 'B-001');

-- Test 1: Org Alpha Owner Admin can see Org Alpha (1) but NOT Org Beta (0)
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
DO $$
DECLARE v_count int;
BEGIN
  SELECT count(*) INTO v_count FROM public.organizations;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: Org A Owner Admin saw % organizations (expected 1)', v_count;
  END IF;
END $$;

-- Test 2: Org Alpha Employee cannot insert into platform_roles (must fail RLS)
SET LOCAL "request.jwt.claims" = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';
DO $$
BEGIN
  BEGIN
    INSERT INTO public.platform_roles (user_id, role) VALUES ('33333333-3333-3333-3333-333333333333', 'super_admin');
    RAISE EXCEPTION 'FAIL: Employee was able to insert super_admin!';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    -- Expected RLS rejection
    NULL;
  END;
END $$;

-- Test 3: Super Admin sees both organizations (2) and audit_logs
SET LOCAL "request.jwt.claims" = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
DO $$
DECLARE v_orgs int; v_logs int;
BEGIN
  SELECT count(*) INTO v_orgs FROM public.organizations;
  SELECT count(*) INTO v_logs FROM public.audit_logs WHERE action = 'SUPER_ADMIN_PROVISIONED';
  IF v_orgs < 2 OR v_logs < 1 THEN
    RAISE EXCEPTION 'FAIL: Super Admin visibility check failed (orgs=%, logs=%)', v_orgs, v_logs;
  END IF;
END $$;

ROLLBACK;
