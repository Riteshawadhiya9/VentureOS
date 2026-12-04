# Supabase setup for Phase 4A

Project reference: `dnisflhwvnmwoqqrhxlq` (Singapore). The public URL and publishable key are in local `.env.local`; the file is Git ignored. Never put database passwords, service role keys, or access tokens in chat or this repository.

Current state (2026-12-02): CLI v3.5.0 is available through `npx`. The project is linked and migrations `202612020001` through `202612020005` are applied remotely. Migration 005 grants guest execution of policy helpers needed by public REST reads. Live types are in `src/types/database.types.ts`. No production seed records have been inserted.

1. Install the Supabase CLI locally (for example, `npm install --save-dev supabase`) and confirm `npx supabase --version`. The CLI was not installed on PATH when this phase was prepared.
2. On your own machine, run `npx supabase login` and complete browser authentication. Alternatively set `SUPABASE_ACCESS_TOKEN` in your terminal without sharing it here.
3. Run `npx supabase link --project-ref dnisflhwvnmwoqqrhxlq`. Enter the database password only in the CLI prompt when requested. The password is available/resettable in the Supabase project dashboard under Database settings.
4. Review the ordered SQL files in `supabase/migrations/`. Run `npx supabase db push --dry-run` first; inspect the pending migration list. Run `npx supabase db push` only after confirming the target project and migration list. This applies additive tables, policies and storage configuration, with no development seed records.
5. Verify with `npx supabase migration list` and inspect tables/policies in the Dashboard SQL editor. Generate live types with `npx supabase gen types typescript --linked --schema public > src/types/database.types.ts` in a trusted terminal. Review the generated file before committing. Do not generate types against the empty database and claim they represent this schema.
6. For local development only, use `npx supabase start`, then `npx supabase db reset`. This loads `supabase/seed.sql`, which is deliberately separate from production migrations. Never run `db reset` against the hosted project.

Signed URLs for private documents must be issued by a future server action after `auth.getUser()` and a fresh ownership/access check. Do not expose a service role key to the browser. The current migration denies direct client insertion of conversation membership and audit logs; later transactional server operations must implement those workflows. End-to-end RLS and Storage tests require a linked database plus separate test identities.
