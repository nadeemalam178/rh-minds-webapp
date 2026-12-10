-- RH MINDS — Phase 9 Migration 010: Default First-Party Organization (RH MINDS)
-- Ensures RH MINDS is the initial/default tenant organization, distinct from customer tenants,
-- while keeping Platform Super Admin independent of organization_memberships.

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS is_first_party boolean NOT NULL DEFAULT false;

-- Guarantee at most one first-party organization exists
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_first_party_org
  ON public.organizations (is_first_party)
  WHERE is_first_party = true;

-- Idempotently initialize or upgrade the existing RH MINDS organization without overwriting existing records
INSERT INTO public.organizations (
  name,
  slug,
  status,
  plan,
  is_first_party,
  metadata
)
VALUES (
  'RH MINDS',
  'rh-minds',
  'active',
  'enterprise',
  true,
  '{"is_first_party": true, "tier": "first_party", "is_default_tenant": true}'::jsonb
)
ON CONFLICT (slug) DO UPDATE
SET
  is_first_party = true,
  metadata = COALESCE(public.organizations.metadata, '{}'::jsonb) || '{"is_first_party": true, "tier": "first_party", "is_default_tenant": true}'::jsonb;
