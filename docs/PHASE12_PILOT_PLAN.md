# RH MINDS — Phase 12 Real Employee Android Pilot Test Plan

## 1. Android Chrome PWA Installation (HTTPS Preview URL)
1. Open the Vercel **Preview** HTTPS URL in **Google Chrome on Android**.
2. Wait for the page to finish loading (`sw.js` registers automatically).
3. Tap the **Chrome menu (⋮)** → **Install app** (or **Add to Home screen** → **Install**).
4. Confirm **RH MINDS** installs and launches from the Android home screen in **standalone** mode (no browser URL bar).

## 2. Employee Pilot Checklist
- [ ] **Auth & Session**: Sign in with pilot employee credentials; close and reopen standalone PWA to confirm session persists; test Sign Out and Sign In again.
- [ ] **Theme & Responsiveness**: Switch `System` / `Light` / `Dark` in Account Menu; verify no horizontal overflow or clipped controls.
- [ ] **Dashboard**: Confirm greeting, live shift card, and honest empty/active states.
- [ ] **Attendance & GPS**: Select `Office` or `Remote` → Check In → grant Android location permission → verify GPS coordinates/accuracy capture on check-in event → verify `09:30` late rule and `540`-minute shift countdown → Check Out (or confirm early checkout warning).
- [ ] **Attendance History & Corrections**: View monthly history and submit a test correction request.
- [ ] **Leave**: Submit a leave application (once leave policies/holidays are configured), verify pending status does not deduct balance.
- [ ] **Communication**: Read an announcement & acknowledge it; open Messages, send a message, and attach a file (private `attachments` bucket).
- [ ] **Offline & Recovery**: Toggle Airplane Mode → navigate to confirm `/offline` fallback renders cleanly without crashing → restore network and verify recovery.

## 3. Owner Admin Verification Checklist (`data@rhminds.org`)
- [ ] View pilot employee in `/dashboard/employees`.
- [ ] Review pilot attendance record and approve/reject test correction request.
- [ ] Review and approve/reject test leave request in `/dashboard/leave-approvals`; verify balance updates only on approval.
- [ ] Verify `/dashboard/reports` filters and CSV export reflect the pilot employee's records accurately.
