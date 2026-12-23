# Deployment D2 — Profile privacy and fictional demo data

## Scope and exposure

The previous `profiles_public` policy allowed every API caller to read every
profile. The additive migration limits full profile reads to owners, listed
profiles, the owning founder for a
non-withdrawn job application, and the existing live MFA-verified Admin check.
Listed profiles require a completed Investor or Mentor record. A separate
security-barrier view exposes only user ID, name, role and
avatar path for completed non-Admin members, including Talent. Community,
connection and messaging labels use this projection. Full profile API SELECT
is limited to user ID, role, name, bio, avatar path, onboarding status and
location. Account timestamps, Auth identities, email addresses, private
documents, role-specific private data and Admin factor mappings are excluded.
Review public listing fields and member summaries before a public demo.

Existing profile writes, role guards and Admin MFA checks remain in place.
Mentor details now require a completed Mentor profile. Talent-specific details
remain owner-only. Public discovery remains subject to each table's existing
publication and visibility policies. Profile timestamps are no longer used
for directory ordering; avatar replacement compares the previous avatar path
before updating to retain conflict protection.

## Local validation

Run `node scripts/phase16-local-validation/d2-privacy.mjs` after installing
the dependencies in that script's directory. It replays the migration chain
in disposable in-memory PostgreSQL with pgvector and checks the D2 SQL suite.
The bootstrap models Supabase Auth and Storage; it does not prove live
PostgREST, Auth, Storage or hosted behavior. The seed guard is tested against
the default database; the seed body is exercised with its database-name guard
simulated only in the disposable instance.

`supabase/seeds/d2_fictional_demo.sql` is opt-in and never part of migrations
or automatic seed configuration. It requires an empty isolated local database
named `ventureos_demo_local`, the postgres operator, a local socket/loopback
connection, and `SET ventureos.local_demo_seed = 'on'` in the same session.
It creates fictional non-login identities with reserved example addresses,
without passwords, Admin accounts, documents or payments. Example funding
links are placeholders, not live opportunities. Do not run it on hosted
Supabase. Destroy only the disposable local database when finished.

## Proposed Testing migration and sanitization

1. Obtain separate Testing approval. Verify the project identity, take a
   recoverable backup, compare complete migration histories and dry-run the
   exact pending migrations in order. Review any previously pending Phase 20
   migration separately. Stop on drift or unexpected privilege inheritance.
2. Apply the additive privacy migration only after all prerequisites are
   approved. Verify history and effective grants, and run the rollback-only
   D2 suite plus existing security regressions. Check real anonymous and
   authenticated discovery, owner edits and MFA-protected Admin access.
3. Before any hosted sanitization, inventory sensitive fields and record
   dependencies read-only. Prepare an exact allowlist of synthetic records,
   backup and review proposed changes. Obtain separate approval for each
   hosted data change. Preserve existing hosted accounts and their data;
   do not bulk-delete or overwrite profiles. Use fictional local data for
   screenshots until a separately approved hosted seed plan exists.
4. Redaction changes current documents only. Existing Git history, clones,
   logs and backups retain historical content. Keep the repository private,
   review access, and rotate any credentials found. History rewriting requires
   separate authorization and coordination. Use project-ref placeholders in
   commands and substitute the verified target privately.

If validation fails, stop and use a reviewed forward-fix migration. Restoring
broad profile access would reintroduce exposure. No hosted changes or deployment
are authorized by this plan.

Supabase guidance on [column privileges](https://supabase.com/docs/guides/database/postgres/column-level-security)
and [row security](https://supabase.com/docs/guides/database/postgres/row-level-security)
explains the separate controls used here.
