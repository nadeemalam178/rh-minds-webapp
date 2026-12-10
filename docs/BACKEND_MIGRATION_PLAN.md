# RH MINDS — Phase 8 Backend Migration Plan

Phase 7 establishes the multi-tenant database schema, RLS, audit logging, and Supabase SSR session foundation while keeping Phase 1–6 `localStorage` demo mode functional (`NEXT_PUBLIC_DEMO_MODE=true`).

## Phase 8 Migration Order
1. **Auth & Session**: Switch `AuthProvider` from `rhminds_demo_role` to `supabase.auth.signInWithPassword` + `/api/auth/me` using `getServerAuthContext()`.
2. **Workforce**: Migrate `rhminds_workforce_v3` (`WorkforceProvider`) to `organization_memberships`, `departments`, `teams`, and `team_members`.
3. **Attendance & Corrections**: Add `attendance_sessions`, `attendance_records`, and `attendance_corrections` tables with RLS and migrate `AttendanceProvider`.
4. **Leave & Holidays**: Add `leave_policies`, `leave_balances`, `leave_applications`, `leave_adjustments`, and `company_holidays` tables and migrate `LeaveProvider`.
5. **Communication & Settings**: Migrate `MessagesProvider` (with Supabase Realtime), `AnnouncementsProvider`, and `SettingsProvider` (`organizations.settings`).
6. **Super Admin Control Center**: Build dedicated `/platform` routes guarded by `requireSuperAdmin()` for organization lifecycle, Owner Admin provisioning, and platform audit logs.
