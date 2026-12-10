-- RH MINDS — Phase 8 Migration 005: Attendance, Corrections, Leave & Holiday Tables

-- 1. Attendance Records (one daily/active session per membership per date)
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  date_key date NOT NULL,
  check_in_at timestamptz,
  check_out_at timestamptz,
  work_mode text NOT NULL DEFAULT 'Office' CHECK (work_mode IN ('Office', 'Remote')),
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'present', 'late', 'incomplete', 'absent', 'on_leave', 'weekly_off', 'holiday')
  ),
  is_late boolean NOT NULL DEFAULT false,
  elapsed_minutes integer NOT NULL DEFAULT 0 CHECK (elapsed_minutes >= 0),
  check_in_gps jsonb,
  check_out_gps jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (membership_id, date_key)
);

-- 2. Attendance Correction Requests (auditable, never silently overwrites attendance_records)
CREATE TABLE IF NOT EXISTS public.attendance_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  attendance_record_id uuid REFERENCES public.attendance_records(id) ON DELETE SET NULL,
  date_key date NOT NULL,
  correction_type text NOT NULL CHECK (
    correction_type IN ('Missed Check-In', 'Missed Check-Out', 'Late Justification', 'Work Mode Update')
  ),
  original_summary text NOT NULL,
  requested_change text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by_membership_id uuid REFERENCES public.organization_memberships(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Leave Policies (per organization)
CREATE TABLE IF NOT EXISTS public.leave_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code text NOT NULL CHECK (code IN ('CL', 'SL', 'EL', 'LWP', 'OTHER')),
  name text NOT NULL,
  annual_quota numeric(5,1) NOT NULL DEFAULT 8 CHECK (annual_quota >= 0),
  carry_forward_max numeric(5,1) NOT NULL DEFAULT 0 CHECK (carry_forward_max >= 0),
  allow_half_day boolean NOT NULL DEFAULT true,
  exclude_sundays boolean NOT NULL DEFAULT true,
  exclude_holidays boolean NOT NULL DEFAULT true,
  is_paid boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, code)
);

-- 4. Company Holidays (per organization)
CREATE TABLE IF NOT EXISTS public.company_holidays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  date_key date NOT NULL,
  type text NOT NULL CHECK (
    type IN ('National Holiday', 'State Holiday', 'Company Holiday', 'Department Holiday')
  ),
  description text DEFAULT '',
  department_id uuid REFERENCES public.departments(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Leave Balances (per membership & leave code)
CREATE TABLE IF NOT EXISTS public.leave_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  leave_code text NOT NULL CHECK (leave_code IN ('CL', 'SL', 'EL', 'LWP', 'OTHER')),
  total_days numeric(5,1) NOT NULL DEFAULT 0,
  used_days numeric(5,1) NOT NULL DEFAULT 0 CHECK (used_days >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (membership_id, leave_code)
);

-- 6. Leave Applications
CREATE TABLE IF NOT EXISTS public.leave_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_code text NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  leave_code text NOT NULL CHECK (leave_code IN ('CL', 'SL', 'EL', 'LWP', 'OTHER')),
  start_date date NOT NULL,
  end_date date NOT NULL,
  day_mode text NOT NULL CHECK (day_mode IN ('full', 'half')),
  days numeric(4,1) NOT NULL CHECK (days > 0),
  reason text NOT NULL,
  attachment_path text,
  contact_during_leave text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'info_requested', 'cancelled')
  ),
  reviewed_by_membership_id uuid REFERENCES public.organization_memberships(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  decision_note text,
  audit_trail jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

-- 7. Auditable Leave Balance Adjustments
CREATE TABLE IF NOT EXISTS public.leave_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.organization_memberships(id) ON DELETE CASCADE,
  leave_code text NOT NULL CHECK (leave_code IN ('CL', 'SL', 'EL', 'LWP', 'OTHER')),
  delta numeric(5,1) NOT NULL,
  reason text NOT NULL,
  created_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_attendance_org_date ON public.attendance_records(organization_id, date_key DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_member_date ON public.attendance_records(membership_id, date_key DESC);
CREATE INDEX IF NOT EXISTS idx_corrections_org_status ON public.attendance_corrections(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_leave_apps_org_status ON public.leave_applications(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_leave_apps_member ON public.leave_applications(membership_id, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_holidays_org_date ON public.company_holidays(organization_id, date_key);
