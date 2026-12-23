# Phase 20C — Zero-cost deployment guide

This is a proposed runbook. It authorizes no deployment, production migration,
account provisioning or configuration changes. Production remains NO-GO until
the owner separately approves the release and an independent human security
review is recorded. The academic demo may use Testing only.

## Free-tier boundaries

- Use Vercel Hobby only for eligible personal/non-commercial work. Confirm
  eligibility and current [Hobby limits](https://vercel.com/docs/plans/hobby)
  before creating a project. Use the supplied `vercel.app` address; no domain
  purchase is required. Limit usage and stop at free quotas.
- Supabase Free has usage limits and no automatic daily backups. Review
  [current pricing](https://supabase.com/pricing) and
  [backup guidance](https://supabase.com/docs/guides/platform/backups).
- No paid plan, trial conversion, billing activation, paid AI fallback,
  payment processing or paid infrastructure is authorized. Confirm account
  limits and spending controls manually. If a required feature or SMTP
  sender cannot be provided for free, pause launch.

## Hosting and environment

The repository uses Next.js App Router, npm and Node 22. CI runs checks only.
See [the Testing-only setup guide](./VERCEL_TESTING_SETUP.md). Creating a Git-connected Vercel project
can enable automatic deployments. Disable automatic Git deployments using
the documented [Git configuration](https://vercel.com/docs/project-configuration/git-configuration)
before connecting production, or use a deliberately unconnected project
and an explicitly authorized manual deployment. Verify the actual settings
before any push. Use the Next.js preset, repository root, `npm ci` install and
`npm run build` build. Do not set `VENTUREOS_BUILD_DIR` on Vercel.

For a future reviewed configuration, Vercel documents this `vercel.json`
setting to disable automatic deployments on all branches:

```json
{"git":{"deploymentEnabled":false}}
```

The repository now contains this setting in `vercel.json`. Verify the effective
hosting settings and manual deployment procedure before connecting Git.

Set environment scopes separately in the hosting dashboard. Never upload
`.env.local` or `.env.testing.local`. Preview must use Testing only.

| Variable | Production setting |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Approved Production project URL, never Testing |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Matching public key |
| `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` | Server-only, only if required by approved server operations |
| `DEMO_BOOKING_ENABLED` | `false` or absent |
| `RAZORPAY_TEST_MODE_ENABLED` | `false` or absent; omit all Razorpay keys |
| `COPILOT_EXTERNAL_PROCESSING_ENABLED`, `COPILOT_PRIVATE_CONTEXT_ENABLED` | `false` |
| Provider keys and free-tier confirmation variables | Omit unless separately approved and validated |

Do not put secret keys in `NEXT_PUBLIC_*`, source, logs or screenshots. Changes
to [Vercel environment variables](https://vercel.com/docs/environment-variables)
require a new build/deployment. Confirm project URL and key belong together
without printing keys. Keep Testing accounts and credentials out of Production.

## Auth and email

1. Choose the final HTTPS origin. Set Supabase Auth Site URL to that origin.
   Allowlist the exact application callback `https://<host>/auth/callback`;
   verify signup and recovery query parameters work with the allowlist. Avoid
   broad wildcard production redirects. See [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
2. If Google OAuth is approved, configure the Google OAuth web client with
   `https://<production-project-ref>.supabase.co/auth/v1/callback` as the
   authorized redirect URI. Set the client ID and secret privately in the
   Production Supabase Google provider settings. Check consent screen status,
   permitted test users and any required verification. See
   [Google Auth setup](https://supabase.com/docs/guides/auth/social-login/auth-google).
3. Configure custom SMTP with an approved zero-cost sender and verified
   domain, if available. Confirm SPF/DKIM/DMARC, sender address, quotas,
   delivery and bounce logs. Test signup confirmation, resend and password
   recovery with controlled inboxes. Supabase's default SMTP is restricted
   and unsuitable for public delivery. See [SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp).
4. Retain email confirmation, Auth rate limits and MFA. Test recovery and
   OAuth on the actual origin before opening access. Do not change Production
   Auth settings without separate approval.

## Backup and recovery rehearsal

- Before migration, verify available disk space and an encrypted off-site
  destination. Free projects need manual backups. Use an explicitly verified
  project reference with the installed CLI, for example
  `supabase db dump --remote=<production-ref> -f schema.sql` and
  `supabase db dump --remote=<production-ref> --data-only --use-copy -f data.sql`.
  Export custom roles with `--role-only` if used. Verify the CLI's target
  output. CLI dump can require Docker; an approved matching-version native
  `pg_dump` using a private libpq connection service is an alternative.
  Never put passwords in shell history. Keep dumps outside Git.
- Default dumps exclude managed schemas and data. Follow the
  [Supabase restore procedure](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore)
  for Auth, Storage metadata, extensions, roles, privileges and migration
  history. Inventory and export required managed data explicitly. Store the
  migration history separately. Check row counts and file hashes.
- Copy Storage object bytes separately through authorized Storage/S3 access,
  including private buckets. Record bucket configuration, object keys,
  metadata and checksums. Restrict access to backups containing resumes,
  decks or Auth data. Database dumps contain metadata, not object bytes.
- Rehearse restoration into an isolated approved environment. Review target
  default privileges before restoring, restore required schemas/data and
  migration history using the official procedure, restore object bytes via
  Storage APIs, and verify RLS, grants, Auth, object access and counts.
  Never overwrite Production during a rehearsal. Record recovery point,
  restore time and evidence before release.

## Trusted Admin

After approved migrations, verify the operator and intended account through
an independent channel. Create or confirm the account through the trusted
Auth workflow, have the user enroll exactly one verified TOTP factor at
`/mfa`, and have a trusted database operator run
`select private.provision_admin('<profile UUID>');` only after verifying
identity and factor ownership. Test fresh AAL2 access and AAL1 denial.
Keep a trusted operator recovery path. For a lost factor revoke the binding
and affected sessions, verify identity, enroll a replacement and rebind
through the approved operator procedure. Never share TOTP secrets or
permit self-provisioning.

## Release checklist

- [ ] Record human security review, owner approval, exact commit, migration
  inventory and recovery evidence. Confirm Phase 10 approval pause and
  payments/demo switches remain off.
- [ ] Verify Production identity and history read-only. Expected prior count
  is 19; local has 37. Review all pending versions in order and investigate
  any drift. Run the CLI `db push --remote=<production-ref> --dry-run --skip-vault`
  only after explicit authorization for the preflight. Never use the linked
  default implicitly. Stop if the pending set differs.
- [ ] Test release build and security regressions on Testing. Confirm free-tier
  eligibility, SMTP, OAuth callbacks, Auth/MFA and backup restore evidence.
- [ ] In an approved release window, take a fresh backup and apply only the
  reviewed migrations to Production with separate authorization. Verify
  history, RLS, grants, triggers and approval pause before provisioning Admin.
- [ ] Deploy only the approved commit with Production-scoped variables.
  Verify HTTPS, signup/recovery, Google login, role routing, Admin MFA,
  private deck/resume access, notifications and cross-account denial using
  approved controlled accounts. Confirm payments and demo booking remain off.
- [ ] Monitor error rate, Auth delivery/bounces, database usage and logs without
  recording tokens, message bodies or private documents. Pause access if
  quotas or security checks fail.

## Incident and rollback

Stop traffic or disable affected features first. Preserve logs and the
backup, record the exact deployed commit and migration versions, and notify
the owner. Vercel rollback restores an earlier build and its environment;
Hobby rollback availability is limited to the previous deployment. Check
schema compatibility before rollback. Prefer an additive reviewed forward
fix for database changes. Restore backups only with separate authorization
after an isolated rehearsal and a data-loss assessment. Recheck Storage
objects, Auth, RLS, sessions and smoke tests after recovery. See
[Vercel rollback](https://vercel.com/docs/instant-rollback).

## Open gates

Production remains unmodified and unapproved. Human review, explicit release
approval, real hosting configuration, SMTP delivery, OAuth production
allowlists, trusted Admin/MFA recovery, hosted backup/restore evidence and
production smoke tests remain pending. Genuine Razorpay webhook delivery is
unverified; payments remain disabled. Free AI quota and provider availability
are not guaranteed. Demo booking is Testing-only and disabled by default.
