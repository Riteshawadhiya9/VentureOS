# Phase 15 — MVP Integration and Release Readiness

## Final Testing checkpoint

Testing has 32 synchronized migrations and no pending migrations. Production has 19. The trusted operator bound the verified Testing Admin 2 TOTP factor and the owner confirmed the Admin dashboard opened. Real AAL1 access and moderation RPCs were denied. Synthetic expired, revoked-factor and signed-out AAL2 sessions were denied in rollback tests. The owner's live session was preserved.

Phase 15 passed 28 SQL checks. Phases 10–14 passed their regression and cleanup suites. Live Storage denial, non-upsert race and quota checks passed; the synthetic object was removed and its replay tombstone retained. Production remains **NO-GO** pending the operational gates and independent human review. See `PROGRESS.md` for counts and `PHASE_15_RELEASE_CHECKLIST.md` for release steps.

Final local checks passed lint, nonincremental typecheck, 32 Node tests, build and diff checks. The npm audit reported zero vulnerabilities. Existing Supabase Edge Runtime build warnings remain to be verified on the intended hosting runtime. Live revocation of the owner's enrolled AAL2 session was deliberately avoided; stale AAL2 denial was tested in rollback fixtures.

## Scope and boundaries

Audit the integrated MVP on `feature/phase-15-release-readiness`, based on `e41636a493fa2b1d313d9df3f87af1e415717c09`. Preserve the Phase 10 verification approval pause and existing RLS boundaries. Use VentureOS-Testing for approved test activity. Production is read-only. Remote migrations, deployment, paid services, commit and push require separate approval. The owner approved two synthetic Testing accounts and scoped fixture cleanup.

## Audit and evidence

- Inventory implemented routes and role workflows against `prd.md` and `docs/ROUTES.md`. Inspect authorization, private file signing, persistence, validation, error states and responsive behavior.
- Exercise existing Mentor, Talent and Admin Testing identities in isolated sessions. Use only synthetic, precisely scoped fixtures with verified cleanup. Founder and Investor require approved accounts and live end-to-end checks before release.
- Check npm advisories and compatible patches, then validate lint, nonincremental TypeScript, Node tests, build and diff checks. Review Supabase Security Advisors on both projects using read-only access.
- Record evidence separately from assumptions and prior phase results. Stop on security failures and request separate approval for any database change.

## Release gates

The [release checklist](./PHASE_15_RELEASE_CHECKLIST.md) covers Vercel, Auth/OAuth, SMTP, backup/restore, trusted Admin/MFA, environment, monitoring, rollback, demo data and smoke tests. Production migration execution requires separate authorization. Independent human review and owner authorization remain required for a production release.

## Focused blocker resolution

The Phase 15 migration requires AAL2 for database Admin authorization through `private.is_admin()`. A trusted database operator binds the verified TOTP factor. The signed-in enrollment and challenge page and Admin routes use the same authorization. The Phase 10 approval pause remains intact.

Atomic database counters protect message inserts and server-mediated uploads. Restrictive Storage policies block direct writes to managed buckets. Application password quotas cover the app flow; direct Auth calls remain subject to provider limits.

The owner approved synthetic Founder and Investor Testing accounts and scoped fixture cleanup. Their credentials remain in the ignored local account file. Hosting and production configuration still require separate approval.

Production is **NO-GO** until the operational gates and remaining live UI checks are verified.

## Route and workflow inventory

| Area | Routes and access | Review evidence and limits |
| --- | --- | --- |
| Auth | `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/onboarding/role`, `/onboarding/profile`, `/settings` | Email confirmation, safe callback and owner settings reviewed. Testing sign-in passed for Mentor, Talent and Admin. Delivery, recovery and onboarding on production remain unverified. |
| Startups | `/startups`, `/startups/[slug]`, `/dashboard/startups`, `/dashboard/startups/new`, `/dashboard/startups/[id]/edit` | Published discovery and owner management reviewed. External website links now require HTTPS without credentials at submission and rendering. Synthetic Founder publication passed in Testing. |
| Investors and connections | `/investors`, `/investors/[id]`, `/connections`, `/saved` | Public discovery and owner-scoped actions reviewed. Synthetic Investor discovery passed. Connection lifecycle was outside the focused rerun. |
| Pitch decks | `/dashboard/pitch-decks`, `/api/pitch-decks/[id]/open` | Signed access checks owner or approved, unexpired Investor grant and published startup. Links expire after 60 seconds. Synthetic request, approval and revocation and outsider denial passed through authenticated APIs. |
| Jobs and resumes | `/jobs`, `/jobs/[id]`, `/dashboard/jobs`, `/dashboard/jobs/new`, `/dashboard/jobs/[id]/edit`, `/dashboard/jobs/[id]/applications`, `/applications`, `/dashboard/resumes`, `/api/resumes/[id]/open` | Owner checks and private signing reviewed. Talent application and resume screens loaded. Synthetic Founder job, Talent application, duplicate denial and status notification passed through authenticated APIs. |
| Mentorship | `/mentors`, `/mentors/[id]`, `/mentors/[id]/book`, `/bookings` | Existing slot and booking constraints and role checks reviewed. Mentor booking screen loaded. Synthetic Investor booking and Mentor acceptance with notification passed through authenticated APIs. |
| Funding | `/funding`, `/funding/[id]`, `/admin/funding` | Published visibility, Admin curation and owner tracking covered by the Phase 11 rollback suite. |
| Community | `/community`, `/community/[id]`, `/admin` | Authenticated-only access, terminal removal and parent locking covered by Phase 12 regression. Admin and ordinary-user routes checked in browser. |
| Messaging | `/messages`, `/connections` | Accepted-connection membership, sender and cursor guards covered by Phase 13 regression. Live Realtime isolation and delivery were exercised in Phase 13–14 validation. |
| Notifications and dashboards | `/notifications`, `/dashboard/[role]`, `/admin`, `/admin/funding` | Recipient-only delivery and read-state covered by Phase 14 regression. Current browser checks loaded Mentor, Talent and Admin pages at 390, 768 and 1440px. Founder and Investor dashboards need live checks. |

The application also exposes technical sign-out and auth continuation routes. Copilot and the knowledge manager remain planned capabilities. The public footer and landing page now identify Copilot as planned.

## Security and compatibility review

- Reviewed middleware and server-side auth, role guards, private signing routes, database migrations for moderation, messaging and notifications, and the existing RLS regression contracts. Signed URLs are short-lived and returned with private, no-store headers. Phase 10 approval remains paused.
- Fixed callback normalization that could turn a local-looking path into a protocol-relative redirect. Added regression tests for normalized and direct external paths.
- Added safe HTTPS validation for startup websites at write and render boundaries. Existing invalid values are hidden from the public link until corrected.
- npm initially reported one high and one moderate advisory through PostCSS and Next.js. A compatible Next.js PostCSS override resolves the reported dependency tree to 8.5.35. The final audit reported zero vulnerabilities. Removed direct Windows-only SWC and mismatched WASM dependencies so Next.js can select its optional platform compiler on Linux and Windows.
- The Phase 15 migration is applied on Testing. Admin 2 enrollment and trusted activation passed there. Production remains on 19 migrations.
- Security Advisor availability varied across attempts. The classified findings below reflect the successful historical results. Refresh findings before release.

## Risk register

| Severity | Finding | Release action |
| --- | --- | --- |
| Critical | No critical issue identified in the inspected paths and completed checks. | Reassess after current advisor results and human review. |
| High | Production lacks the Phase 15 Admin MFA guard. Production had no Admin profile at inspection. | Apply the reviewed migrations only after release approval, then provision the trusted Admin. Testing validation passed. |
| High | Production recovery, Auth delivery and current security-advisor status are unverified. The pending migrations include an exclusive notification-table lock. | Verify backups, Storage recovery, SMTP, Auth and advisor results. Review lock duration and obtain owner approval before deployment. |
| Medium | Testing passed Storage bypass and quota concurrency checks. Direct Auth endpoint limits depend on provider controls. | Verify provider settings and the signed-upload token expiry window before release. |
| Medium | Focused Founder and Investor workflows passed through authenticated APIs. Full UI submission remains unverified. | Validate the remaining UI paths with approved accounts. |
| Medium | Supabase dependencies emit Edge Runtime warnings during the build. | Verify middleware and Auth behavior on the chosen hosting runtime. |

## Validation method

Testing browser checks used isolated sessions and a locally configured Testing application. They covered public and protected routes, role redirects and selected responsive layouts. The owner completed real TOTP enrollment and confirmed the activated Admin dashboard. Realtime checks used private subscriptions and rejected client sends.

The Phase 10–15 rollback suites passed. `PROGRESS.md` records counts, scoped authenticated API workflow checks, live Storage tests and concurrent quota results. Full UI submission for Founder and Investor workflows remains unverified.

## Production preflight evidence

The initial production read-only migration list and deployment dry run showed 19 applied versions and 12 pending files. The proposed Phase 15 migration adds a thirteenth pending file. No SQL migration was applied. An aggregate-only read-only query found zero invalid funding URLs, zero Admin profiles, both private document buckets marked private, the expected moderation tables, the notification immutability trigger and the Realtime publication. Production had zero notification rows at inspection. These checks do not establish backup availability, SMTP delivery or complete migration compatibility.

## Prioritized release actions

1. Resolve human approval, current Security Advisor access, trusted Admin provisioning and MFA enforcement. Keep production closed until privileged access has been tested.
2. Obtain verified Founder and Investor test identities with owner approval. Exercise the remaining live role flows, private document access, notification delivery and cross-account denials. Clean up only synthetic fixtures.
3. Verify custom SMTP delivery, Auth policy, rate limits and abuse controls, database and Storage recovery, hosting configuration and monitoring. Record evidence in the checklist.

## Historical conditional Testing preflight result

**NO-GO.** Testing has 31 synchronized migrations and the dry run lists only `20261215144217_phase15_admin_mfa_rate_limits.sql`. Production remains at 19. The migration has not been applied.

The proposed upload quota is consumed in server actions. Existing Storage policies also allow authenticated owners to write directly, bypassing that quota. The password-change quota is likewise application-mediated and does not cover direct Auth API calls. Message insertion has a database quota trigger. Resolve the required direct-access enforcement boundary and test it before approval. A trusted upload gateway would need to preserve private bucket ownership and existing document guards. Verify provider Auth limits separately.

The proposed Admin guard checks AAL2 and a currently verified, operator-bound TOTP factor. Testing has two Admin profiles and no verified TOTP factors. A trusted operator must prepare enrollment and recovery. Validate session-to-factor binding and old-token behavior on factor changes before relying on the guard. Real MFA and new migration concurrency tests remain pending.

Both Security Advisor retries returned results. Testing flagged extension placement in `public`, executable SECURITY DEFINER functions and disabled leaked-password protection. Production also flagged RLS without a policy on `audit_logs`. Review exposed functions individually for intended access, retain deny-by-default audit access, and assess extension relocation compatibility. Verify password protection before launch. Advisor warnings alone do not establish exploitability.

## Security design

The migration routes uploads through the trusted server after file validation. A service-only RPC reserves quota and a unique object path atomically. The server uploads once without upsert, then marks the reservation ready. Restrictive Storage policies deny direct API inserts and updates in all five application buckets, including signed-upload issuance and resumable creation. Community attachments remain closed. New private document attachments require a ready server reservation; existing documents remain readable under their existing policies. Failed attempts consume quota.

Reservation paths remain recorded after cleanup to prevent reuse. If upload, finalization or deletion has an ambiguous outcome, the server retains the ledger entry for operator reconciliation. Check the reservation and references, then remove unreferenced objects through the Storage API. Do not delete ledger records to recycle paths. Previously issued signed upload URLs can remain valid for up to two hours. Stop issuance with the migration, allow the full validity window to drain, and verify live denial before declaring the boundary effective. Verify the Storage API version includes the [signed resumable upload fix](https://github.com/supabase/storage/security/advisories/GHSA-8rrf-w776-x75g).

The server requires `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in its secret store. Never expose it to browser code. Reservation RPCs are executable only by `service_role` and trusted database operators. Existing signed upload tokens may remain usable until expiry. Drain their validity window before relying on the new guard. Testing verified direct, signed and resumable denial and concurrent non-upsert uploads.

Supabase [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) cover token requests and several signup, recovery and user endpoints by IP, with separate user cooldowns for email flows. MFA challenge and verification have a fixed IP limit. The application password quota only covers the app's reauthentication action. Direct Auth calls use provider controls. Verify actual project settings and email delivery. Review [password reauthentication](https://supabase.com/docs/guides/auth/password-security) against the current password-change UI before enabling nonce requirements. Leaked-password checks require Pro or above. No paid upgrade is proposed.

Admin activation remains operator-only. Verify identity independently, enroll and verify a TOTP factor, then bind it through `private.provision_admin` as a trusted database operator. The guard checks AAL2, the current single verified bound factor, and the matching live Auth session's `factor_id` and AAL. This denies signed-out sessions and sessions associated with another factor. The migration checks operator access to the required session columns. For loss or replacement, revoke the binding and affected sessions, remove the lost factor through the supported Auth Admin API after identity verification, enroll and bind the replacement, and test fresh AAL2 and AAL1 denial. Keep the trusted operator available. Verify session-column compatibility and real challenge behavior on Testing. [MFA guide](https://supabase.com/docs/guides/auth/auth-mfa) · [Session guidance](https://supabase.com/docs/guides/auth/sessions)

### Advisor finding review

The read-only advisor results from the previous checkpoint were reviewed against the migration source. No production settings were changed.

| Finding | Assessment |
| --- | --- |
| `get_open_mentor_slots` | Intentional public discovery. Returns bounded future available slots and excludes active bookings. |
| `get_requestable_pitch_deck`, `request_pitch_deck_access` | Authenticated discovery/request functions check onboarded Investor identity and published startup state. |
| `replace_pitch_deck` | Checks Founder ownership, object ownership and expected current version under a row lock. |
| `manage_mentorship` | Checks actor role, ownership and transition state, with serialized writes. |
| `admin_resolve_case` | Testing exposure is intentional with the Admin guard and paused approvals. Proposed MFA guard strengthens that boundary. |
| `open_connection_conversation`, `mark_conversation_read`, `unread_message_count` | Testing functions require participant access and accepted connections. |
| `mark_notification_read`, `mark_all_notifications_read` | Testing functions scope writes to the authenticated recipient. |
| `rls_auto_enable` | Production advisor flags the event-trigger helper. Confirm its ownership and event-trigger binding with the provider before any privilege change. A normal RPC cannot invoke an event-trigger return type. |
| `btree_gist` in `public` | Placement advisory. Review dependencies before moving the extension. |
| `audit_logs` RLS without a policy | Production default-deny behavior. Confirm trusted operational access before adding policies. |
| Leaked-password protection disabled | Release decision required. The hosted feature is Pro or above. Use strong password settings and provider rate limits on the current plan. |
4. Recheck production catalog, data constraints and migration locks. Obtain separate approval for the ordered migrations and deployment. Run controlled smoke tests and retain a schema-compatible application rollback and reviewed forward-fix procedure.
