# RH MINDS — Super Admin Bootstrap & Recovery

## Security Design
- There is **no** public Super Admin signup route, **no** client-side role assignment, and **no** hardcoded personal email/password in source code.
- `public.bootstrap_super_admin(target_user_id, reason)` is `SECURITY DEFINER`, executable **only** by `service_role`.
- Once one active `super_admin` exists in `platform_roles`, repeat bootstrap attempts are rejected.

## Activation Procedure
1. Sign up / create your personal platform owner account in Supabase Auth (or sign in through the app once Supabase is connected).
2. Ensure `SUPER_ADMIN_BOOTSTRAP_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are set in `.env.local`.
3. While signed in as that verified user, send a server-authenticated `POST` request to `/api/admin/bootstrap-super-admin`:

```bash
curl -X POST http://localhost:3000/api/admin/bootstrap-super-admin \
  -H "Content-Type: application/json" \
  -H "x-bootstrap-secret: $SUPER_ADMIN_BOOTSTRAP_SECRET" \
  -b "<your-auth-cookies>" \
  -d '{"reason":"Initial platform owner activation"}'
```

4. Verify `{ "ok": true, "result": { "status": "provisioned" } }` and confirm the `SUPER_ADMIN_PROVISIONED` entry in `public.audit_logs`.

## Recovery
If the initial Super Admin account is lost, connect directly via the Supabase Dashboard SQL Editor (privileged DB access) to deactivate the old `platform_roles` row (`is_active = false`) and invoke `SELECT public.bootstrap_super_admin('<new-user-uuid>', 'Controlled recovery');`.
