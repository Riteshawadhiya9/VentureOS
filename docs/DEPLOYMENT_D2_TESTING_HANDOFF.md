# Testing migration handoff

The read-only VentureOS-Testing migration history contains 37 versions. They
match the first 37 of the 40 local versions. The remaining files, in order, are

1. `20261219073555_phase20_booking_overlap_guards.sql`
2. `20261220024506_deployment_d2_profile_privacy.sql`
3. `20261220051204_deployment_d2_1_ai_quota.sql`

These are proposals for a separate approval. No hosted migration was applied.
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
