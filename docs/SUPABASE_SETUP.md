# RH MINDS — Supabase Project Setup

## 1. Create a Supabase Project
1. Create a new project in the Supabase Dashboard.
2. Open **Project Settings → API** and note:
   - Project URL (`NEXT_PUBLIC_SUPABASE_URL`)
   - Anon / Publishable key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - Service Role key (`SUPABASE_SERVICE_ROLE_KEY`, **server-only**)

## 2. Configure Local Environment Variables
Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Fill in:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPER_ADMIN_BOOTSTRAP_SECRET` (generate with `openssl rand -hex 32`)
- `NEXT_PUBLIC_DEMO_MODE=false` (set to `true` while testing localStorage demo mode)

## 3. Apply SQL Migrations
Run the migrations in `supabase/migrations/` in exact order via Supabase CLI (`supabase db push`) or the Supabase SQL Editor:
1. `202612080001_core_multi_tenant_schema.sql`
2. `202612080002_rls_and_security_functions.sql`
3. `202612080003_super_admin_bootstrap_and_audit.sql`
4. `202612080004_rls_verification_tests.sql` (transactional test — rolls back cleanly)

## 4. Verify Connection
Start `npm run dev` and visit `http://localhost:3000/api/health/supabase` to confirm `{ "status": "connected", "schemaReady": true }`.
