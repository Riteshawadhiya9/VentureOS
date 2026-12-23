# Phase 10 production release checklist

Status: **NO-GO**. This is a review and execution checklist, not authorization to deploy. Target production project: `<production-project-ref>`; isolated Testing project: `<testing-project-ref>`. Confirm the project reference again immediately before every stateful operation. Never transfer Testing identities, fixtures, credentials, or private files to production.

## Development merge policy

- The project owner confirmed on 2026-12-13 that this individual final-year project has never been deployed to Vercel or another hosting platform. The repository's only GitHub Actions workflow runs `npm ci`, lint, nonincremental typecheck, unit tests, and build; it contains no deployment or migration step. Recheck hosting links and automation before each future development merge.
- A development-only merge may proceed after a documented AI code/security review with no unresolved merge-blocking finding, green CI on the exact PR head, passing relevant rollback-only database regression and cleanup checks in Testing, and explicit project-owner acceptance of that head. An independent human review is not required for this individual project's development merge. Record the reviewer as AI, never as a human reviewer.
- This development merge policy does not authorize production deployment, migration application, production Admin provisioning, or reopening verification approvals. All production gates below remain mandatory, including an independent human review before production release.

## Current evidence and migration order

- Reviewed PR head at the release-readiness checkpoint: `1f175c247e2507d4bedc17a8ed56010afb8b3697`. Recheck the head, CI, human review, and working tree immediately before release.
- Testing has 26 matching migration versions and the rollback-only regression suite reported 63/63 PASS plus 14/14 cleanup PASS after the approval-pause migration; the corrected standalone workflow also passed. A read-only postcheck found no synthetic fixtures. Production has the 19 Phase 9 versions and no Phase 10 version. These are Testing checkpoint observations, not a production deployment result.
- The **seven** Phase 10 migrations are applied to Testing and must be reviewed and applied to production in this exact chronological order after separate approval:

  1. `20261212090000_phase10_admin_moderation.sql`
  2. `20261212090100_phase10_trusted_verification_guard.sql`
  3. `20261212090200_phase10_respect_startup_moderation.sql`
  4. `20261212100000_phase10_admin_regression_security_guards.sql`
  5. `20261212110000_phase10_revoke_moderation_column_updates.sql`
  6. `20261212120000_phase10_review_security_fixes.sql`
  7. `20261213032928_phase10_pause_verification_approvals.sql`

- **Current approval gate:** The seventh migration adds a trigger that rejects verification approval, including a direct Admin RPC call. It is validated on Testing and has not been applied to production. Keep all real verification approvals closed. The private evidence viewer and auditable review workflow are deferred beyond this MVP.

## Private verification evidence: temporary approval pause

1. Treat `verification_requests.evidence_path` as an untrusted reference, not proof. The current queue has no private evidence viewer. Do not approve real requests through the UI, API, RPC, SQL Editor, or another client. Rejection and report moderation remain functional.
2. The seventh migration blocks transitions to `approved` at the `verification_requests` table, including direct Admin RPC requests. Failed approvals must leave target verification timestamps, request status and timestamps, audit logs, and notifications unchanged. Validate this with the revised rollback-only suite and a real Admin JWT on Testing before production deployment.
3. Keep private evidence private. Do not publish a Storage bucket or expose document contents, signed URLs, tokens, or personal identifiers in decisions, logs, PRs, or chat. The private evidence viewer and auditable review workflow are deferred. A future, separately reviewed and approved additive change is required before any approval pathway can reopen.

## Backup and recovery gate

- A production operator must inspect **Database > Backups** for this exact project and record the newest usable restore point, retention, backup type, and expected recovery-point/recovery-time objectives. If no suitable backup exists, stop; arrange an approved logical backup or PITR first. Do not put backup contents or credentials in the repository.
- Rehearse restoration to an isolated project when feasible, verify schema, row counts, Auth dependencies and a representative application read, and document who can authorize an actual restore. A restore to the production project is a separate destructive decision and will interrupt service and discard writes after the chosen restore point.
- Database backups contain Storage metadata, **not Storage object bytes**. Inventory the private buckets and independently verify a protected object backup/retention and recovery method. Reconcile database metadata with object availability during any restore. Supabase also notes custom-role passwords may require reset after a daily-backup restore. See the [Supabase backup and restore guide](https://supabase.com/docs/guides/platform/backups).

## Auth, SMTP and administrator gate

- Configure production custom SMTP only with separate approval and an owned sender domain. Verify SPF/DKIM (and DMARC policy where used), sender identity, callback allowlist, Auth email templates and rate limits. With controlled mailboxes, prove signup confirmation, resend and password recovery reach the inbox; inspect provider delivery/bounce events and Supabase Auth logs. A successful API response alone is not delivery evidence. Keep email confirmation enabled. See [Supabase SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp) and [VentureOS Auth configuration](AUTH_CONFIGURATION.md).
- Review production Auth settings: leaked-password protection (currently reported disabled by Security Advisor), password policy, OTP lifetime, rate limits/CAPTCHA, session lifetime, email-change controls, redirect origins, and dashboard operator MFA. Decide and verify how the application requires MFA for a production Admin; the present server action checks the Admin role but does not require an MFA assurance level. Record the chosen enforcement before granting a production Admin role. See [Supabase password security](https://supabase.com/docs/guides/auth/password-security) and [production checklist](https://supabase.com/docs/guides/deployment/going-into-prod).
- Production currently has no Admin profile. Create a real Auth identity through a supported Auth flow, with a usable email identity and verified delivery; never insert directly into `auth.users`. **Only after all seven approved migrations and the approval-pause guard have passed**, use `private.provision_admin(uuid)` as `postgres` or `supabase_admin` through an approved trusted operator session. Confirm API roles and `service_role` lack effective EXECUTE, the provisioner is `SECURITY INVOKER`, the profile role guards remain enabled, and the Admin signs in normally with the required MFA. Provisioning does not permit verification approval while the pause is active. Do not expose an operator credential in the app.

## Independent review and deployment preflight

- Before **production deployment**, obtain an independent **human** security/code approval on the exact release head. Recheck unresolved threads, CI, dependency changes, and all seven migration files. An AI review does not satisfy this production gate even when it supported a development-only merge.
- Reconfirm production project ref, healthy status, 19 existing migration versions, catalog compatibility, policies, table/column grants, inherited role privileges, function ownership and EXECUTE, enabled triggers, and relevant data constraints. Record the baseline and current Security Advisor findings. Stop on any unexpected drift.
- Run a **dry run only** with the installed CLI after checking its `db push --help` output, for example `supabase db push --dry-run --skip-vault --remote=<production-project-ref>`. It must list exactly seven approved pending migrations in version order, with no seed/role changes. Never bypass a safety rejection or automatically repair migration history.

## Approved deployment and smoke-test sequence

1. Obtain separate explicit production deployment approval. Arrange a controlled window, a named operator, backup/restore readiness, and a stop condition. Keep production Admin provisioning closed until the database approval-pause guard is verified; real verification approval remains closed for this MVP.
2. Apply only the approved migrations in chronological order using the Supabase CLI, preserving their exact local versions. Stop immediately on a failed migration; do not re-execute an applied file or silently alter migration history.
3. Verify local/remote version equality and zero pending migrations; inspect effective API UPDATE/EXECUTE privileges, RLS, trigger bindings, function owner/security/search path, verified-at guards, approval-pause guard, and Security Advisor changes. With these seven migrations, the target history is 26 versions.
4. Exercise real JWT sessions for an Admin and non-admin users: direct report/verification UPDATE denial, blocked Admin verification approval with unchanged state, cross-owner target denial, verified profile editing without timestamp changes, removed post/comment visibility, admin report resolution/rejection, exactly one audit and notification per successful decision, stale-decision behavior, and no unauthorized state change. Verify signup, resend and recovery end to end. Check no synthetic fixtures remain.
5. Release the application only after database and Auth checks pass. Monitor application, database, Auth and delivery errors; confirm no private evidence or tokens appear in logs. Record reviewer, timestamps, versions, smoke-test evidence and any accepted limitations.

## Incident response

- On migration or smoke-test failure, stop rollout and preserve logs/history. Determine whether the failed transaction rolled back and which versions were actually recorded; do not blindly retry or repair history. Prefer a reviewed additive forward fix for schema/policy defects.
- Roll back the application deployment independently when compatible. Database migrations have no automatic down path. A production database restore requires separate incident approval, a known restore point, downtime and explicit acceptance of post-restore-point data loss. Restore Storage objects separately as needed and validate Auth, RLS, API privileges, audit consistency, notifications and application behavior before reopening traffic.
