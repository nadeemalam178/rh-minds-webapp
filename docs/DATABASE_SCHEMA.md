# RH MINDS — Multi-Tenant Database Schema

All tables live in the `public` schema and use `uuid` primary keys, foreign-key constraints, and `timestamptz` audit timestamps.

## Core Tables
- **`organizations`**: Multi-tenant root (`id`, `name`, `slug`, `status` [`active` | `suspended` | `deactivated`], `plan`, `settings`).
- **`profiles`**: 1:1 with `auth.users(id)` (`full_name`, `email`, `phone`, `status`). Auto-created via `on_auth_user_created` trigger. Never stores passwords or platform roles.
- **`platform_roles`**: Independent of `organizations` (`user_id`, `role = 'super_admin'`, `is_active`, `provisioned_by`, `provisioned_at`).
- **`organization_roles`**, **`permissions`**, **`role_permissions`**: RBAC catalog for `owner_admin`, `manager`, and `employee`.
- **`organization_memberships`**: Links `user_id` to `organization_id` with `role_code`, `employee_code`, `department_id`, `team_id`, `manager_membership_id` (self-referencing FK with `manager_membership_id <> id` guard), and `status`.
- **`departments`**, **`teams`**, **`team_members`**: Organization-scoped department and team structure.
- **`audit_logs`**: Immutable, append-only ledger recording `actor_user_id`, `actor_role`, `organization_id`, `action`, `target_table`, `target_record_id`, `before_data`, `after_data`, `reason`, and `created_at`.
