# Testing migration handoff

The read-only VentureOS-Testing migration history contains 37 versions. They
match the first 37 of the 40 local versions. The remaining files, in order, are

1. `20261219073555_phase20_booking_overlap_guards.sql`
2. `20261220024506_deployment_d2_profile_privacy.sql`
3. `20261220051204_deployment_d2_1_ai_quota.sql`

## Testing application completed

The three migrations above were applied to the verified VentureOS-Testing
project only. History now matches all 40 local versions and the dry run reports
zero pending migrations. The original workspace remains linked to Production.

Before application, a private PostgreSQL custom-format backup was saved outside
the repository. Its checksum and full archive read passed. A disposable local
restore recovered all 37 prior migration-history rows. Full managed-project
restoration and Storage object-byte restoration were not tested. Keep the
backup private and retain it until the release is reviewed.

The live privacy and quota suites passed 37/37 and 38/38 respectively. The
Phase 20 overlap suite and Phase 10, 15 and 19 suites completed successfully.
The Phase 16 live suite could not run because its required published Founder
deck fixture was absent; its isolated local suite passed 63/63. Live API checks
confirmed anonymous private-column denial, public summaries, owner access and
denial of an unrelated Talent profile. No hosted accounts were seeded.

The live run exposed missing required MFA factor timestamps in the two D2 test
fixtures. The test files and local Auth bootstrap were corrected without
changing applied migrations or weakening assertions. These corrections must
be reviewed and included in PR #16 before merge. Native independent-session
quota validation remains deferred until AI activation.

## Recovery and future application

The following steps apply to any separately approved environment. Do not repeat
the migrations on Testing.
The local CLI link points to Production. Do not run a linked push from this
workspace. Use an isolated CLI work directory linked explicitly to the verified
Testing project, and confirm the target and full history immediately before any
approved operation. Take a recoverable backup, check the dry run lists exactly
the three files above, and stop on drift or any unexpected dependency.

After separately approved application, verify 40 matching versions and zero
pending migrations. Run the rollback-only privacy and quota suites and relevant
historical security regressions, then verify effective grants and RLS with
anonymous, owner, unrelated-user and MFA Admin sessions. Keep payment, demo
booking and external AI disabled. Do not seed hosted accounts or data as part of
the migration. On failure, stop and review a forward fix; do not restore broad
profile grants or repair history automatically.

Native independent-session quota contention remains unverified. It is deferred
until AI activation and must pass before enabling any external provider. The
single-session local replay does not establish concurrent behavior. Production
deployment, billing and hosted data changes require separate authorization.
