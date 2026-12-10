# RH MINDS — Production Deployment & Rollback Checklist (Phase 12)

## 1. Required Vercel Environment Variables
Configure in **Vercel Project → Settings → Environment Variables** (Production & Preview):

| Variable | Scope | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Client + Server | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + Server | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only** | Never prefix with `NEXT_PUBLIC_` |
| `NEXT_PUBLIC_DEMO_MODE` | Client + Server | Must be `"false"` in production |

> **Do NOT set `SUPER_ADMIN_BOOTSTRAP_SECRET` in Vercel production.** HTTP Super Admin bootstrap is also hard-blocked when `NODE_ENV === "production"`.

## 2. Vercel Build & Project Settings
- **Framework Preset**: Next.js
- **Build Command**: `npm run build`
- **Install Command**: `npm ci`
- **Node.js Version**: 20.x or 22.x LTS
- **Security Headers**: Configured in `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`).

## 3. Supabase Production Configuration
1. **Authentication → URL Configuration**:
   - **Site URL**: `https://<your-production-domain>`
   - **Redirect URLs**: Add `https://<your-production-domain>/auth/callback`
2. **Authentication → SMTP Settings**:
   - Configure a verified custom SMTP provider (Resend, Postmark, AWS SES, etc.).
   - Verify **one real invitation** and **one real password-reset** email reach a real inbox before onboarding employees.
3. **Storage**:
   - Confirm private `attachments` bucket exists (`public: false`, 10 MB limit) and Storage RLS policies from `0006` are active.
4. **Database Backups & PITR**:
   - Verify daily automated backups (and enable Point-in-Time Recovery on Supabase Pro) before onboarding live employees.

## 4. Rate Limiting & Error Monitoring
- **Application Layer**: `proxy.ts` + `lib/security/rate-limit.ts` enforces per-instance sliding-window limits (`30/min` on `/api/admin/*`, `/api/auth/*`, `/api/platform/invitations`; `120/min` on `/api/*`).
- **Edge / Multi-Instance**: Enable Vercel Firewall / WAF rate-limiting rules (or Upstash Redis) for distributed multi-region enforcement.
- **Error Monitoring (Recommended before launch)**: Connect Sentry (`@sentry/nextjs`) or Vercel Log Drains for real-time exception alerting.

## 5. Pre-Launch RH MINDS Organization Gates
1. Assign RH MINDS (`74a4c877-e70d-4403-a85a-5a241fed99ad`) Owner Admin in `/platform/organizations/74a4c877-e70d-4403-a85a-5a241fed99ad` (**Assign Existing User as Owner Admin**).
2. Complete `/dashboard/setup` (company profile, departments, teams, attendance rules, leave policies, holidays).
3. Verify `/api/health/supabase` returns `{"status":"connected","configured":true,"demoMode":false,"schemaReady":true}`.

## 6. Deployment & Rollback Procedure
- **Deploy**: Push to `main` (or run `vercel --prod` after approval gates). Smoke test `/`, `/auth/supabase`, `/platform`, `/dashboard`, and `/api/health/supabase`.
- **Rollback**: In **Vercel → Deployments**, select the previous known-good deployment and click **Promote to Production** (instant edge rollback). For database changes, never run destructive drops; apply forward-fix SQL migrations.
