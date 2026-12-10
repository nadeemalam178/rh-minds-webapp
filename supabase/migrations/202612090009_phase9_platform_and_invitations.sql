-- RH MINDS — Phase 9 Migration 009: Platform Control Center, Organization Metadata & Owner Admin Invitations

-- 1. Extend organizations with contact & metadata fields
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Owner Admin Invitations table (Super Admin -> Organization Owner Admin onboarding)
CREATE TABLE IF NOT EXISTS public.owner_admin_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  designation text NOT NULL DEFAULT 'Owner Admin',
  phone text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  invited_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_owner_invites_org_status
  ON public.owner_admin_invitations(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_owner_invites_email
  ON public.owner_admin_invitations(lower(email), status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_owner_invite
  ON public.owner_admin_invitations(organization_id, lower(email))
  WHERE status = 'pending';

ALTER TABLE public.owner_admin_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner_invites_super_admin_only" ON public.owner_admin_invitations;
CREATE POLICY "owner_invites_super_admin_only"
  ON public.owner_admin_invitations
  FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- 3. Enforce organization status = 'active' in RLS helper functions
-- Suspending an organization immediately blocks ordinary organization access without deleting historical data.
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
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.status = 'active'
      AND o.status = 'active'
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
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE om.organization_id = target_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.status = 'active'
      AND o.status = 'active'
      AND om.role_code = ANY(allowed_roles)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_membership_id(target_org_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT om.id
  FROM public.organization_memberships om
  JOIN public.organizations o ON o.id = om.organization_id
  WHERE om.organization_id = target_org_id
    AND om.user_id = auth.uid()
    AND om.status = 'active'
    AND o.status = 'active'
  LIMIT 1;
$$;
