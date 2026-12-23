# VentureOS Agent Instructions

## Purpose and source of truth

VentureOS is a full-stack startup ecosystem for founders, investors, mentors, and talent. The canonical product requirements are in [`prd.md`](./prd.md). The approved visual baseline is the Stitch export under [`stitch-designs/`](./stitch-designs/), including `ventureos_design_system.md` and the 38 supplied HTML screen designs.

The planning and architecture set was approved. Phases 2 through 9 are complete and merged on `main`. Phase 10 FR-09 code is complete and validated in VentureOS-Testing; production deployment remains pending. Consult `docs/PROGRESS.md` for the exact verification record before changing code.

When documents disagree, use this precedence:

1. Explicit human decisions in the current task.
2. `prd.md` requirements and acceptance criteria.
3. The design-system guidance and screen layouts in `stitch-designs/`.
4. These agent conventions and the other files in `docs/`.

## Current status

An earlier Phase 10 Testing checkpoint exercised startup verification approval, rejection, and report resolution before the approval pause. That historical approval result does not validate the new guard. Guest route denial and simulated Mentor/Talent RLS checks passed. Responsive width checks, lint, nonincremental typecheck, 10 Node tests, and an isolated production build passed at that checkpoint. Consult `docs/PROGRESS.md` for current release gates.

Phase 9 FR-08 is merged on `main`. Phase 10 FR-09 code is complete: verification/report queues, transactional admin decisions, audit logging, affected-user notifications, and verified-startup badges. All seven Phase 10 migrations are applied only to VentureOS-Testing (`<testing-project-ref>`), where 26 local and remote migration versions match and the deployment dry run is up to date. Production remains at 19 versions. The rollback-only suite passed 63 regression cases and 14 cleanup assertions, and the corrected standalone workflow passed. The seventh migration, `20261213032928_phase10_pause_verification_approvals.sql`, pauses verification approvals at the database boundary while preserving rejection and report moderation. The Admin UI and server action also block approvals. The private evidence viewer and auditable review workflow are deferred; no real verification approval is permitted until they are implemented, independently reviewed, and enabled through a separately approved database change. See `docs/PROGRESS.md` and `docs/PHASE_10_RELEASE_CHECKLIST.md`. Phase 11 Funding Marketplace is implemented on `feature/phase-11-funding`; its additive migration is applied only to Testing, with 27 synchronized versions and 22 regression plus four cleanup checks passing. Production deployment remains a separate gate.

## Quality-first implementation

- Verify the requested environment and branch before any stateful work.
- Validate every database migration against PostgreSQL before calling it complete; use the explicitly approved isolated test project for remote PostgreSQL validation when local PostgreSQL is unavailable.
- Recheck the exact project ID immediately before each database mutation.
- Prefer schema constraints and narrowly granted security-definer RPCs for concurrent state transitions; keep RLS enabled and do not loosen policies to make tests pass.
- Use synthetic identities/records only, record exact cleanup selectors, and clean them up after verification.
- Complete independent implementation and test work while waiting at approval gates; never apply an unapproved remote migration.
- Run lint, type checking, functional/security tests, and a production build before a local phase commit. Do not run development and production builds together in the same output directory.

## Collaboration protocol

- Codex owns architecture, database design/migrations, backend integration, security, authorization, tests, and technical documentation unless explicitly reassigned.
- Google Antigravity owns Stitch-derived UI implementation and visual review unless explicitly reassigned.
- Use one shared repository and one canonical PRD.
- Before implementation, agree on the milestone, files, acceptance criteria, and owner.
- Do not let both agents edit the same file or migration sequence concurrently.
- Use separate branches/worktrees when work can overlap; review diffs before merging.
- Every handoff must record: task, files changed, migration changes, tests run, known issues, and next step.
- Human approval is required for destructive migrations, production deployments, new paid services, major design changes, and changes to the product scope.

## Development merge and production release gates

- For this individual final-year project, a development-only PR may merge into `main` after a documented AI code/security review finds no unresolved merge-blocking issue, CI passes on the exact head, relevant rollback-only database regressions and cleanup pass in Testing, and the project owner explicitly accepts that head. Record AI review as AI review; never label it independent human approval.
- Before a development merge, verify that merging cannot automatically deploy to production or apply database migrations. The project owner confirmed on 2026-12-13 that VentureOS has never been connected to Vercel or another hosting platform. The current GitHub Actions workflow runs checks only. Recheck hosting and automation whenever configuration changes.
- A development merge is not production release approval. Production still requires an independent human security/code review, a separate explicit owner deployment authorization, and every backup, restore, SMTP, Auth/MFA, migration preflight, trusted Admin provisioning, and smoke-test gate in `docs/PHASE_10_RELEASE_CHECKLIST.md`. Never treat AI review or a green CI run as a substitute.

## Design preservation rules

- Preserve Stitch layout, information hierarchy, imagery, typography, spacing, navigation, and content intent.
- Treat the HTML screens as visual references, not production behavior or a backend contract.
- Do not replace approved images without human approval. The current export uses remote `lh3.googleusercontent.com` image URLs; verify availability and usage rights before production use and do not silently substitute them.
- Use the design tokens from `ventureos_design_system.md`: Midnight Green `#0B1210`, Deep Forest `#12372A`, Emerald `#1D7554`, Champagne Gold `#C9A96E`, Warm Ivory `#EDE9DF`, Muted Sage `#A8B9AD`, Card Surface `#14231C`, and Outline `#2A3A32`.
- Use Space Grotesk for display/headings, Inter for interface/body text, and JetBrains Mono for identifiers and tabular technical values.
- Preserve the dark tonal surfaces, 12-column responsive layout, 256px desktop dashboard sidebar, 4px/8px spacing base, subtle borders, and restrained motion.
- Validate responsive behavior at 390px, 768px, and 1440px. Support keyboard navigation, visible focus, labels, reduced motion, loading, empty, error, success, and permission-denied states.
- Avoid pure-white section backgrounds, arbitrary Tailwind colors, neon gradients, fake metrics, fake verification badges, and hardcoded production records.

## Technology constraints

- Proposed stack: Next.js App Router, TypeScript, Tailwind CSS, accessible reusable components, Supabase PostgreSQL/Auth/Private Storage/Realtime, and Vercel/Supabase managed deployment.
- Enforce authorization in the database with RLS and repeat sensitive permission checks in server-side operations.
- Keep provider keys and service-role credentials server-side.
- Before final production deployment or user-facing launch, custom Supabase Auth SMTP and end-to-end delivery checks for signup confirmation, resend, and password recovery are mandatory. Keep email confirmation enabled; verify sender-domain authentication, provider delivery/bounce events, callback allowlists, and Supabase Auth logs. Do not change production SMTP/Auth settings without separate explicit approval, and never put SMTP secrets or recovery tokens in chat or source control.
- Add the optional Python/FastAPI RAG service only if the approved implementation needs it; pgvector may remain in the same PostgreSQL instance.
- Use UTC timestamps, UUIDs, foreign keys, indexes for discovery/membership, transactions for state changes, and documented deletion/retention rules.

## Security rules

- Deny by default. Test cross-account access, admin escalation, private pitch deck/resume access, message membership, and RAG authorization.
- Admin is provisioned server-side and is never self-selected.
- Keep private buckets private and expose files only through short-lived signed URLs after authorization.
- Validate file size/type/content, sanitize filenames and user content, rate-limit authentication/chat/uploads, prevent XSS, and avoid logging secrets or private document/chat contents.
- Do not provide automated investment, legal, or personalized financial advice.
- Use synthetic demo data rather than confidential startup data.

## Definition of done

Do not claim a feature is complete because a screen exists. A feature requires real persistence, validated inputs, correct role permissions, linked routes, responsive UI, all relevant states, and passing relevant tests. The release must include setup documentation, migrations, test results, known limitations, and a deployed URL only if hosting is configured.

## Working method

1. Inspect the existing repository and relevant Stitch screen before changing anything.
2. Update the appropriate planning document before making a cross-cutting decision.
3. Work one approved milestone at a time.
4. Keep scope changes explicit; do not silently add features.
5. Run proportional checks and document blockers.
6. Stop at human review gates.


