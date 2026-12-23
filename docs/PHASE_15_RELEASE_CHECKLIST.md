# Phase 15 production release checklist

This is a proposed runbook. Production is on 19 migrations. No deployment, migration, seeding, provisioning or configuration change is authorized by this document. Require independent human security review and explicit owner authorization before executing production changes.

## Before the release window

- [ ] Obtain human review of the complete release diff, migration SQL and dependency changes. Record reviewer, commit, approval and release owner.
- [ ] Complete live Founder and Investor acceptance with approved accounts, including startup publication, investor discovery, deck access, jobs, applications, resumes, booking and status notifications. Exercise cross-account denial and clean up synthetic data.
- [ ] Confirm Testing is synchronized with the release commit, all rollback suites pass, and the Phase 10 verification approval pause remains active.
- [ ] Review current Supabase Security Advisors and Auth settings. The latest successful read-only results and classifications are in the release plan. Resolve release-relevant findings before release.
- [ ] Confirm provider quota, SMTP sender-domain authentication, delivery and bounce monitoring. Test signup confirmation, resend and password recovery with controlled inboxes. Keep email confirmation enabled and use exact callback allowlists.
- [ ] Verify Auth rate limits and abuse protection. Decide whether Google OAuth is required. The current UI uses email/password; if enabled later, verify provider credentials, the Supabase provider callback and the application callback separately.
- [ ] After separately approved migrations, have the intended Admin enroll one TOTP factor at `/mfa`. Independently verify the person's identity and factor enrollment with the trusted database operator. Run `select private.provision_admin('<profile UUID>');` as the trusted operator to bind the verified factor. Sign in again, complete the TOTP challenge and verify Admin access at AAL2. Never self-select Admin. Revoke the binding and review sessions if the factor is lost.
- [x] Validate the Phase 15 migration and `supabase/tests/phase15_security_regression.sql` on Testing. Phase 10–14 rollback suites passed. Testing Admin 2 was activated by the trusted operator after verified TOTP enrollment; AAL1 denial and owner-confirmed AAL2 dashboard access passed. Existing production Admins still require separate activation.
- [ ] Verify provider Auth limits, CAPTCHA and password settings. Application password-change quotas do not cover direct Auth calls. Native limits are endpoint/IP or user based as documented by Supabase. Confirm actual project settings and test signup, recovery and password changes before enabling reauthentication requirements.
- [ ] Configure the server-only `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` through the secret manager before using uploads. Verify reservation RPCs are inaccessible to API users. Allow previously issued signed upload URLs to expire before declaring the new boundary effective. Test real Storage requests, concurrent uploads, failure cleanup and private document access on Testing after separate approval.
- [ ] Monitor expired reservations and unreferenced objects after failures. Remove orphan objects through the Storage API after checking document and profile references. Keep existing private buckets private.
- [ ] Prepare Admin recovery before activation. Verify the operator and account holder through an independent channel. Revoke the database factor binding, revoke affected sessions, and use the server-only [Auth Admin factor deletion API](https://supabase.com/docs/reference/javascript/auth-admin-deletefactor) for a lost factor after approval. Have the user enroll a replacement at `/mfa`, verify its identity and bind it with `private.provision_admin`. Verify a fresh AAL2 session and AAL1 denial. Keep a trusted database operator available throughout.

## Backups and recovery

- [ ] Verify database backup availability, timestamp, retention, restore permissions and recovery objectives with the provider. Record the recovery point and test restoration in an isolated environment. Do not restore over production without separate approval.
- [ ] Back up Storage objects separately, including private resumes and pitch decks. Verify bucket policies, object inventory and access controls in an isolated restore. Database backups do not contain Storage object bytes.
- [ ] Capture migration history and schema/policy state before deployment. Identify lock duration and data-volume risks, particularly the notification payload rewrite and table lock in the Phase 14 migration.
- [ ] Assign an incident owner and maintenance window. Pause affected writes if needed. Prefer a reviewed forward-fix migration after a failure. Never edit applied migrations or blindly repair history. Restore only with owner approval after assessing data loss and Storage consistency.

## Hosting configuration

- [ ] Obtain approval before creating or connecting a hosting project. In Vercel use the Next.js preset, repository root, Node.js 22, `npm ci` and `npm run build` with framework-managed output. Disable automatic production deployment until the owner approves a release.
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL` to the intended production project URL and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to its publishable key in the production environment only. Keep secret keys server-side. Do not use production credentials in previews or CI. Verify build and runtime environment isolation.
- [ ] Configure the approved HTTPS domain, Supabase Site URL and exact redirect URLs including `/auth/callback`. Verify OAuth callback configuration if enabled. Verify private Storage buckets and signed URL expiry.
- [ ] Configure error monitoring and alert ownership without logging tokens, message bodies, document contents or private evidence. Verify safe log retention and incident contact.

## Migration and deployment sequence

- [ ] Reconfirm project ref `<production-project-ref>`, release commit and 19 applied versions. Run `npx supabase db push --remote=<production-project-ref> --dry-run --skip-vault` and compare the exact ordered list below. Stop on any mismatch.
- [ ] Review production compatibility, privileges, existing data constraints, table locks and backup freshness. Obtain separate explicit approval for migration execution and deployment.
- [ ] After approval, apply the reviewed migrations in order, verify history and effective permissions, and rerun a dry run. Stop if any check fails. Never reapply an already recorded version.
- [ ] Provision the trusted Admin through the reviewed operator path and verify MFA before enabling privileged access. Preserve the verification approval pause.
- [ ] Deploy the approved application revision only after database checks pass. Verify health and controlled email delivery. Keep a known-good application revision available for rollback after assessing schema compatibility.

## Smoke tests and incident response

- [ ] Test signup, confirmation, recovery, onboarding, each role dashboard, navigation and mobile layouts at 390, 768 and 1440px.
- [ ] Test synthetic startup, discovery, private deck access and denial, job application and resume privacy, mentorship, funding, community moderation, messaging isolation and notifications. Verify Admin audit records and blocked verification approvals.
- [ ] Verify Realtime isolation, read counts and notification deduplication. Remove only precisely identified synthetic fixtures and confirm cleanup.
- [ ] Monitor errors, Auth delivery, database locks and latency. If a security check fails, restrict access, preserve audit evidence and notify the owner. Roll back the application only when schema-compatible. Use a reviewed forward fix or separately approved isolated restore for database recovery.

## Pending migration order

1. `20261212090000_phase10_admin_moderation.sql`
2. `20261212090100_phase10_trusted_verification_guard.sql`
3. `20261212090200_phase10_respect_startup_moderation.sql`
4. `20261212100000_phase10_admin_regression_security_guards.sql`
5. `20261212110000_phase10_revoke_moderation_column_updates.sql`
6. `20261212120000_phase10_review_security_fixes.sql`
7. `20261213032928_phase10_pause_verification_approvals.sql`
8. `20261213093229_phase11_funding_tracking_guards.sql`
9. `20261214003248_phase12_community_guards.sql`
10. `20261214123552_phase12_unconditional_parent_lock.sql`
11. `20261214221658_phase13_private_messaging_security.sql`
12. `20261215122057_phase14_notification_integration.sql`
13. `20261215144217_phase15_admin_mfa_rate_limits.sql` (applied to Testing only)

## Demo data

Use synthetic identities and clearly labeled nonconfidential records only after approval. Record exact fixture IDs, ownership and cleanup selectors. Never copy real Testing accounts or private documents into production.
