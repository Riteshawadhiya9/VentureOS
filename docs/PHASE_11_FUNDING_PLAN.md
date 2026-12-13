# Phase 11 — Funding Marketplace implementation plan

Status: planning only. No Phase 11 code, migration, seed, or remote change is authorized by this document. Production Phase 10 deployment remains a separate release gate.

## Scope and baseline

Implement PRD FR-10 (P1) as a small sourced-opportunity directory: a trusted Admin creates, edits, publishes, and archives funding opportunities; users search them, save them, and track their own application status. Official HTTPS links take users to the external program. VentureOS does not submit applications or claim funding outcomes.

Existing tables `public.funding_opportunities` and `public.funding_tracking`, their RLS policies, and `/funding` and `/funding/[id]` pages are the starting point. The current funding pages contain Stitch sample cards and counts. Review the supplied funding directory and detail HTML in `stitch-designs/` before UI work; remove sample metrics when wiring live data. Reuse the existing schema unless a specific acceptance criterion needs an additive migration.

## Proposed work sequence

1. **Confirm contract and ownership.** Inspect the live Testing schema, grants, RLS, and current funding/saved-item behavior. Agree on the minimum opportunity fields, publish/archive rules, official-source verification method, and whether existing `funding_tracking` is the single save/status record. Codex owns database, authorization, server actions, tests, and technical documentation; Antigravity owns Stitch-derived UI once the contract and files are agreed.
2. **Admin curation.** Provide an Admin-only path to manage sourced opportunities, with server validation of title, official HTTPS URL, eligibility, deadline, and status. Keep draft and archived records out of public discovery. Validate the official source before publishing and record a non-sensitive source/version reference. Add a migration only if existing constraints or RLS cannot safely support the agreed contract; do not edit applied migrations.
3. **User directory and tracking.** Replace static `/funding` and detail content with real published records, bounded search/filter/pagination, accurate empty/error states, and a safe external-link action. Let authenticated users save/unsave and move only their own tracking row among the existing statuses. Do not fabricate counts or claim external submission.
4. **Security and acceptance.** Test anonymous published-only reads, Admin-only opportunity writes, cross-account tracking denial, malformed URLs, archived/draft invisibility, duplicate-save behavior, and permitted status changes. Exercise authenticated browser flows for Admin and ordinary users; validate 390/768/1440px layouts, keyboard use, and clear external-site wording. Run lint, nonincremental typecheck, unit tests, production build, and `git diff --check`.
5. **Testing and handoff.** Apply any approved additive migration to VentureOS-Testing only after project-ref/history/dry-run checks. Use synthetic opportunities and rollback-only SQL where practical, verify cleanup, then record exact results in `docs/PROGRESS.md`. Seek a separate owner decision before a development merge or production release.

## Out of scope

Automated scraping, paid data feeds, external application submission, investment advice, RAG, production migration, hosting setup, and reopening verification approvals. Phase 10 production gates remain in `docs/PHASE_10_RELEASE_CHECKLIST.md`.
