# Supabase setup

## Local development

Use an isolated local Supabase stack or a separately authorized Testing project.
Do not use Production for development. The app requires the project URL and
publishable key in the ignored `.env.local`. Server-only upload and Copilot
persistence operations may also require a secret key. Never place it in a
`NEXT_PUBLIC_*` variable.

For a fresh local stack, install the prerequisites described in the
[Supabase CLI guide](https://supabase.com/docs/guides/local-development/cli/getting-started).
From the repository root, start the local stack with `npx supabase start`.
Check the local status privately and configure the matching local URL and
publishable key. The CLI applies the local migrations to the fresh stack.
Use `npx supabase db reset` only for a disposable local database after
confirming the target and reviewing seed data. It deletes local data.

For Testing, use the separately ignored `.env.testing.local` and pin the URL
to the approved Testing project. The existing
`scripts/phase18-testing-server.mjs` starts an isolated Testing server on
port 3108 with payments disabled unless explicitly configured. Inspect its
current flags before use. Never copy Testing credentials into source control.

## Migration safety

Review all SQL in `supabase/migrations/` and compare the complete migration
history. The CLI defaults to local operation; for an authorized hosted
preflight use an explicit `--remote=<project-ref>` and `--dry-run --skip-vault`.
Verify the target and pending list. Applying migrations requires separate
approval. Never modify applied migrations, repair history automatically, or
run a hosted reset. See the [deployment guide](PHASE_20_DEPLOYMENT_GUIDE.md)
for production release and recovery gates.

## Security verification

Run the relevant rollback-only scripts in `supabase/tests/` in an isolated
local database or an explicitly approved Testing window. Tests create
synthetic records inside transactions. Independent-session tests need a
native PostgreSQL instance; single-session emulation cannot prove races.
Do not expose database passwords, access tokens or private object contents.

Use trusted operator provisioning for Admin access. Keep private buckets
private, validate uploads through the managed server flow and review
Storage policies after migrations. Record backup and recovery evidence
before any production release.
