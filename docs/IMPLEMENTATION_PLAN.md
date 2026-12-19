# VentureOS Implementation Plan

Status: The development MVP through Phase 19 is integrated. Phase 20 adds
release readiness and a separately gated Testing-only free booking path.
Testing has 37 synchronized migrations; Production remains unmodified at the
previously recorded 19. Production release is NO-GO. See
[PROGRESS.md](PROGRESS.md) and the [deployment guide](PHASE_20_DEPLOYMENT_GUIDE.md)
for evidence and remaining gates.

## Planning baseline

The complete requirements are in `prd.md`. The Stitch export under `stitch-designs/stitch_ventureos_startup_ecosystem_platform/` contains 38 HTML screens and `ventureos_design_system.md`. The screens are static visual references and contain placeholder data, demo links, Tailwind CDN usage, Google Fonts, Material Symbols, and remote image URLs. They are not an implementation or authorization contract.

## Release strategy

Build the persisted, role-aware core application before Venture Copilot. Each milestone ends with a review gate. P0 must be demonstrable before P1, and P1 must be stable before P2 RAG work.

## Milestones and gates

| Milestone | Scope | Required gate |
|---|---|---|
| M0 — baseline | Inventory final Stitch export; approve routes, architecture, schema, permission matrix, hosting assumptions, retention policy, and ownership split | Human approval of planning documents |
| M1 — foundation | Next.js App Router, TypeScript, Tailwind tokens, fonts, accessible primitives, layouts, navigation, responsive shell, error/loading primitives | Visual comparison at 390/768/1440 and accessibility review |
| M2 — identity | Supabase Auth, email verification, login/logout/reset, onboarding, role provisioning, profile privacy, RLS and negative authorization tests | Cross-account and protected-route tests pass |
| M3 — startup/investor core | Startup CRUD/status/moderation, public discovery, filters/pagination, investor profiles, connections, private pitch decks and signed access | Founder/investor end-to-end flow and private-file denial tests |
| M4 — work and mentorship | Jobs, resumes, applications, status updates, mentor slots, bookings, cancellation, overlap/race protection | Duplicate application and concurrent booking tests |
| M5 — ecosystem features | Funding directory/tracking, community, saved items, messages, notifications, role dashboards, settings, admin moderation/audit | Role matrix, membership, recipient-only, moderation and audit tests |
| M6 — MVP release | Deployment, synthetic demo accounts/data, setup guide, observability, CI, lint/typecheck/build/E2E, responsive and permission review | Full-stack MVP demo passes all release checks |
| M7 — RAG extension | Approved document ingestion, page-aware chunks, permission-filtered retrieval, citations, chat history, revocation/deletion behavior, evaluation set | Phase 16 Testing validation completed; provider availability and private external processing remain limited |
| M8 — final delivery | Architecture diagrams, final report, demo script, deployment handoff, viva preparation | Human acceptance of deliverables |

## Workstream order

1. Freeze the visual and route baseline; do not redesign during M0.
2. Define database schema, RLS policies, status transitions, and permission matrix before UI wiring.
3. Establish the authenticated application shell and shared components.
4. Implement P0 vertical slices with persistence and tests, in the order M2 → M3 → M4.
5. Implement P1 modules and connect dashboard metrics to authorized records.
6. Run security, accessibility, responsive, and end-to-end regression checks.
7. Only then implement RAG with authorization as part of retrieval, citations, and cached-result handling.

## Acceptance checklist for every feature

- User story and role scope documented.
- Server-side validation and typed response/error contract.
- Database persistence and migration reviewed.
- RLS and server authorization tests, including denial cases.
- Loading, empty, error, success, and permission-denied states.
- Responsive layout and keyboard/focus behavior.
- Stitch visual review with no unapproved design substitution.
- Audit/notification behavior where applicable.
- Relevant unit/integration/E2E checks and a progress entry.

## Historical decisions before M0 closes

- Confirm the final Stitch export and whether newer screens exist outside this archive.
- Confirm team size, exact Codex/Antigravity file ownership, and branch/worktree process.
- Confirm hosting budget and deployment environments.
- Confirm retention/deletion rules for accounts, decks, resumes, messages, and RAG source documents.
- Confirm moderation policy and Google OAuth requirement.
- Confirm whether “Join Room” in the mentor dashboard remains a non-integrated meeting record as required by the PRD.


## Authorized Phase 4C integration (2026-12-02)
Raman owns dashboard routes/components/data; Harvey owns settings routes/components/profile logic. Integration owns shared clients/types, onboarding protections, additive migration 007, rollback-only existing-identity security checks and final checks/docs. Add location, lock completed roles, and allow owner/prefix-scoped avatar deletion. No seeds/accounts, destructive operations or deployment. Browser verification remains required before completion.
