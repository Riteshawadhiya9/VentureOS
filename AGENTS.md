# VentureOS Agent Instructions

## Purpose and source of truth

VentureOS is a full-stack startup ecosystem for founders, investors, mentors, and talent. The canonical product requirements are in [`prd.md`](./prd.md). The approved visual baseline is the Stitch export under [`stitch-designs/`](./stitch-designs/), including `ventureos_design_system.md` and the 38 supplied HTML screen designs.

The planning and architecture set was approved. Phases 2 through 7 are complete; Phase 7 remains on local branch `feature/phase-7-pitch-decks` pending human review. Consult `docs/PROGRESS.md` for verification details before changing code.

When documents disagree, use this precedence:

1. Explicit human decisions in the current task.
2. `prd.md` requirements and acceptance criteria.
3. The design-system guidance and screen layouts in `stitch-designs/`.
4. These agent conventions and the other files in `docs/`.

## Current status

PR #1 pre-merge concurrency fix is verified on `feature/phase-7-pitch-decks`. Migration `20261204090000_phase7_atomic_deck_replacement.sql` is applied remotely. Live Founder concurrent upload test passed (one success, one denial, one active deck); sequential replacement and cleanup passed. Investor B's direct cross-account Storage upload and replacement RPC were denied. The temporary test route was deleted. Remote reads show zero active test decks, zero test Storage objects, and the startup still draft. Final lint, typecheck, and production build passed; the production route list excludes the test route. Do not merge or start Phase 8 without approval.

Phase 7 live Founder/Investor verification passed: authorized private PDF viewing, 60-second signed URL expiry, rejection and post-revocation denial, replacement, removal, and persistence. Both synthetic deck records are revoked, their Storage objects are absent, and the controlled startup is a private draft. Migrations `20261204074020` and `20261204075910` are applied remotely. Preserve all four accounts, the startup, and Stitch references. Keep dev/build output directories separate due to OneDrive readlink errors. No merge or Phase 8 without approval. See `docs/PROGRESS.md` for test limits and the prior streamed 404/HTTP 200 limitation.

## Collaboration protocol

- Codex owns architecture, database design/migrations, backend integration, security, authorization, tests, and technical documentation unless explicitly reassigned.
- Google Antigravity owns Stitch-derived UI implementation and visual review unless explicitly reassigned.
- Use one shared repository and one canonical PRD.
- Before implementation, agree on the milestone, files, acceptance criteria, and owner.
- Do not let both agents edit the same file or migration sequence concurrently.
- Use separate branches/worktrees when work can overlap; review diffs before merging.
- Every handoff must record: task, files changed, migration changes, tests run, known issues, and next step.
- Human approval is required for destructive migrations, production deployments, new paid services, major design changes, and changes to the product scope.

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


