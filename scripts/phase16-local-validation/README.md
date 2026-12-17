# Phase 16 local database validation

This harness runs the repository migrations in an in-memory PGlite PostgreSQL
19 engine with pgvector, pgcrypto and btree_gist. It models the required
Supabase-managed schemas, roles and functions. It uses synthetic data only.
The fixture seed temporarily disables document triggers to create a synthetic
legacy deck in the isolated model. It never connects to a hosted project.

From the repository root:

```powershell
npm ci --prefix scripts/phase16-local-validation --ignore-scripts --no-audit --no-fund
npm test --prefix scripts/phase16-local-validation
```

PGlite has one backend. This does not validate independent sessions, MVCC
interleavings, PostgREST, managed Auth, Storage, or Realtime. Use a separate
local Supabase stack for those checks before approving Testing deployment.

## Full local Supabase setup on Windows

Install/update WSL 2 and Docker Desktop using the official instructions at
https://docs.docker.com/desktop/setup/install/windows-install/ . On supported
Windows versions, run `wsl --install` in an elevated terminal if WSL is absent,
restart if prompted, and run `wsl --update`. Install Docker Desktop, select
the WSL 2 backend, start Docker and verify `docker info`. Check applicable
Docker licensing terms before installation.

Use a separate directory to avoid changing repository configuration or links.
From the repository root, run

```powershell
$repo = (Get-Location).Path
$local = Join-Path $env:TEMP ("ventureos-phase16-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $local | Out-Null
npx supabase init --workdir $local
Copy-Item -Recurse (Join-Path $repo "supabase/migrations") (Join-Path $local "supabase/migrations")
Copy-Item (Join-Path $repo "scripts/phase16-local-validation/seed.sql") (Join-Path $local "supabase/seed.sql")
npx supabase start --workdir $local
docker ps --format "{{.Names}}"
```

Check the local project ID in the generated config and select only its
`supabase_db_<project_id>` container. Run the rollback suite using that exact
container, substituting its local name below.

```powershell
$db = "supabase_db_<project_id>"
Get-Content -Raw (Join-Path $repo "supabase/tests/phase16_rag_regression.sql") |
  docker exec -i $db psql -U postgres -d postgres -v ON_ERROR_STOP=1
npx supabase stop --workdir $local
```

The seed is for the isolated local stack only. Do not link it to a hosted
project. Run separate psql sessions with distinct transactions to test
source-index version races, revoke versus index, per-user quota contention and
cross-account reads. Do not treat the single-backend harness as proof of those
properties. Check actual container names before invoking psql.

## GitHub-hosted independent-session validation

The manual-only `Phase 16 database validation` workflow uses a disposable
GitHub-hosted Linux runner and a pgvector PostgreSQL 17 service. It replays the
33 migrations with modeled Supabase schemas, seeds synthetic identities, runs
all 63 rollback assertions, and opens separate psql backends for duplicate
indexing, revocation versus indexing, quota contention and cross-account
conversation reads. Lock waits are verified with `pg_blocking_pids`. The
service is discarded when the job ends. No hosted Supabase connection or AI key
is used. This still does not test real Supabase Auth, Storage or Realtime APIs.

The workflow runs on pushes to the Phase 16 feature branch or manual dispatch and has a 15-minute job limit.
It requires separate approval to publish the files and run it. GitHub requires
the workflow file on the default branch for manual dispatch, so the feature-branch push triggers the initial run. Review the code
and billing limits first. The script refuses execution outside a GitHub-hosted
Actions runner and checks the service image before using Docker exec.

This workflow has been statically checked only. Its PostgreSQL execution and
concurrency outcomes remain unverified until an approved run completes.
GitHub's [billing documentation](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
explains included usage. This private repository consumes the owner's
included compute allowance. Check [account billing](https://github.com/settings/billing)
for the actual remaining allowance and set a stop-usage budget before dispatch
if charges must be prevented. The connector does not expose the billing balance.
