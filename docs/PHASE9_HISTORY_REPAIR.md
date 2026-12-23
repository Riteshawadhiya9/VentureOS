# Phase 9 migration history reconciliation

Status: completed 2026-12-11. Approved metadata-only repair was applied to both projects. PR #3 was merged and phase-9-complete was pushed.

Use the supported `supabase migration repair` command, not migration execution or edits to historical SQL. The existing cached CLI v3.5.0 supports explicit `--remote=<project-ref>` and `--status applied|reverted`. Supabase documents that repair changes tracking metadata only: https://supabase.com/docs/guides/deployment/database-migrations#step-3-if-the-migration-history-table-is-wrong

Production target: `<production-project-ref>`. Testing target: `<testing-project-ref>`.

## Exact mapping

Production already matches repository versions for the first 16 entries. Repair only these three production entries:

| Recorded version | Canonical repository version |
| --- | --- |
| 20261211092135 | 20261211090000 |
| 20261211092144 | 20261211090100 |
| 20261211092256 | 20261211090200 |

Testing requires these 19 metadata mappings:

| Recorded version | Canonical repository version |
| --- | --- |
| 20261211003811 | 202612020001 |
| 20261211003819 | 202612020002 |
| 20261211003833 | 202612020003 |
| 20261211003838 | 202612020004 |
| 20261211003841 | 202612020005 |
| 20261211003844 | 202612020006 |
| 20261211003847 | 202612020007 |
| 20261211003858 | 202612030008 |
| 20261211003914 | 202612030009 |
| 20261211003921 | 202612030010 |
| 20261211003930 | 202612030011 |
| 20261211003938 | 202612030012 |
| 20261211003945 | 20261204074020 |
| 20261211003952 | 20261204075910 |
| 20261211003955 | 20261204090000 |
| 20261211004007 | 20261205090000 |
| 20261211004011 | 20261211090000 |
| 20261211011747 | 20261211090100 |
| 20261211080356 | 20261211090200 |

## Execution after approval

1. Recheck each exact project identity and history; save a private snapshot of migration metadata before editing. Compare recorded SQL and catalog state with canonical files before marking versions applied.
2. Prevent concurrent migration deployments. For each project, mark canonical versions `applied` using `migration repair --remote=<exact-ref> --status applied <versions>`, then remove the obsolete tracking entries with `--status reverted <old-versions>`. These commands do not execute or undo schema SQL. Stop on any failure and inspect history before continuing.
3. Verify all 19 canonical versions match the repository, with no obsolete entries. Inspect CLI help for `migration list` and `db push` and run a read-only dry run against each explicit target. Require no pending migrations before merge. Never use seed or include-all flags to bypass mismatches.
4. Recheck permissions and record counts. Preserve all accounts, profiles, bookings, and Storage objects. No schema changes or migration SQL re-execution is authorized by this plan.
5. Commit documentation, update PR #3, review the final head, merge after verification, synchronize main, and push annotated `phase-9-complete`.

## Security notices for final audit

Production advisors after the approved Phase 9 deployment reported:

- Intentional SECURITY DEFINER execution on the bounded public slot RPC and authenticated mentorship/pitch-deck RPCs. Review role/ownership checks and fixed search paths during the final audit. https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable
- `public.rls_auto_enable` has anon/authenticated execute grants; inspection confirms it returns `event_trigger`, rather than an ordinary callable RPC. Review unnecessary grants separately; do not change them during history repair.
- `btree_gist` resides in public. https://supabase.com/docs/guides/database/database-linter?lint=0014_extension_in_public
- `audit_logs` has RLS enabled without policies, denying API access by default. https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- Leaked-password protection is disabled. https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

These notices were not silently remediated. Existing industry-filter, measured mobile viewport, OneDrive build, and Realtime Edge warnings remain documented in PROGRESS.md. Copilot review was unavailable due quota; there are no unresolved inline review threads at the inspected PR head `a2c8240`.
