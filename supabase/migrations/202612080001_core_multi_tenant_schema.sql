-- RH MINDS — Phase 7 Migration 001: Core Multi-Tenant Schema
-- Normalized PostgreSQL foundation with UUID PKs, FKs, indexes, and constraints.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Organizations (Multi-Tenant Root)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
  plan text NOT NULL DEFAULT 'enterprise',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. User Profiles (1:1 with auth.users; never stores passwords or platform roles)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  phone text,
  avatar_url text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Independent Platform Roles (Super Admin is backend-provisioned, independent of orgs)
CREATE TABLE IF NOT EXISTS public.platform_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role = 'super_admin'),
  is_active boolean NOT NULL DEFAULT true,
  provisioned_by uuid REFERENCES public.profiles(id),
  provisioned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- 4. Organization Roles & Permissions Catalog
CREATE TABLE IF NOT EXISTS public.organization_roles (
  code text PRIMARY KEY CHECK (code IN ('owner_admin', 'manager', 'employee')),
  label text NOT NULL,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.permissions (
  code text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_code text NOT NULL REFERENCES public.organization_roles(code) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES public.permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

-- 5. Departments & Teams (Scoped by organization_id)
CREATE TABLE IF NOT EXISTS public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);

CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);

-- 6. Organization Memberships (Links user -> organization -> org role -> manager)
CREATE TABLE IF NOT EXISTS public.organization_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_code text NOT NULL REFERENCES public.organization_roles(code),
  employee_code text NOT NULL,
  designation text NOT NULL DEFAULT 'Team Member',
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  manager_membership_id uuid REFERENCES public.organization_memberships(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
  joining_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id),
  UNIQUE (organization_id, employee_code),
  CHECK (manager_membership_id IS NULL OR manager_membership_id <> id)
);

CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (team_id, membership_id)
);

-- 7. Immutable Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role text NOT NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_table text NOT NULL,
  target_record_id text NOT NULL,
  before_data jsonb,
  after_data jsonb,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_platform_roles_user ON public.platform_roles(user_id) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_org_memberships_org ON public.organization_memberships(organization_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user ON public.organization_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_org_memberships_manager ON public.organization_memberships(manager_membership_id);
CREATE INDEX IF NOT EXISTS idx_departments_org ON public.departments(organization_id);
CREATE INDEX IF NOT EXISTS idx_teams_org ON public.teams(organization_id);
CREATE INDEX IF NOT EXISTS idx_team_members_org ON public.team_members(organization_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON public.audit_logs(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_user_id, created_at DESC);

-- Seed Organization Roles & Permissions
INSERT INTO public.organization_roles (code, label, description) VALUES
  ('owner_admin', 'Owner Admin', 'Full administrative control within their own organization'),
  ('manager', 'Manager', 'Team attendance, leave approvals, and direct-report oversight'),
  ('employee', 'Employee', 'Personal attendance, leave requests, and permitted directory')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, description) VALUES
  ('org.settings.manage', 'Update organization profile and operational settings'),
  ('employees.manage', 'Create, edit, activate, and deactivate employees in own org'),
  ('employees.read_directory', 'View active employee directory in own org'),
  ('teams.manage', 'Create and manage departments and teams in own org'),
  ('hierarchy.manage', 'Assign and reassign reporting managers in own org'),
  ('leave.approve', 'Approve or reject leave requests for direct reports'),
  ('attendance.correct_review', 'Review attendance correction requests for direct reports'),
  ('reports.org', 'View organization-wide analytics and export reports'),
  ('reports.team', 'View direct-report team analytics'),
  ('reports.self', 'View personal attendance and leave reports'),
  ('announcements.manage', 'Create, publish, and archive organization announcements')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_code, permission_code) VALUES
  ('owner_admin', 'org.settings.manage'),
  ('owner_admin', 'employees.manage'),
  ('owner_admin', 'employees.read_directory'),
  ('owner_admin', 'teams.manage'),
  ('owner_admin', 'hierarchy.manage'),
  ('owner_admin', 'leave.approve'),
  ('owner_admin', 'attendance.correct_review'),
  ('owner_admin', 'reports.org'),
  ('owner_admin', 'announcements.manage'),
  ('manager', 'employees.read_directory'),
  ('manager', 'leave.approve'),
  ('manager', 'attendance.correct_review'),
  ('manager', 'reports.team'),
  ('employee', 'employees.read_directory'),
  ('employee', 'reports.self')
ON CONFLICT (role_code, permission_code) DO NOTHING;

-- Auto-create profile on Supabase Auth signup (never assigns super_admin or org roles)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
