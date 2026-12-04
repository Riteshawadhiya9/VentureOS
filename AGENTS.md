# VentureOS Agent Instructions

## Purpose and source of truth

VentureOS is a full-stack startup ecosystem for founders, investors, mentors, and talent. The canonical product requirements are in [`prd.md`](./prd.md). The approved visual baseline is the Stitch export under [`stitch-designs/`](./stitch-designs/), including `ventureos_design_system.md` and the 38 supplied HTML screen designs.

The planning and architecture set was approved. Phases 2 through 6 have been authorized and implemented in this conversation. Consult `docs/PROGRESS.md` for implementation and verification status before changing code.

When documents disagree, use this precedence:

1. Explicit human decisions in the current task.
2. `prd.md` requirements and acceptance criteria.
3. The design-system guidance and screen layouts in `stitch-designs/`.
4. These agent conventions and the other files in `docs/`.

## Current status

Phase 4B, Phase 4C, Phase 5, and Phase 6 are complete. Migration 012 was applied remotely with explicit hosted-mutation consent; remote history matches. Investor discovery, watchlist, nonbinding interests, and connection lifecycle have live browser and JWT security evidence. Investor B's connection to Founder A is accepted; B removed the startup from its watchlist and withdrew interest. The synthetic Phase 5 startup `e4d12242-b34a-4319-8752-82f45badd09e` is again a private draft owned by A. The detail URL shows a 404 page with `noindex` and no private content, although Next.js streaming returns HTTP 200; this is a remaining status/SEO limitation. See the top of `docs/PROGRESS.md` for test evidence and other limits. Preserve all four test accounts, existing records, and Stitch references. Keep development and build outputs separate due to prior OneDrive `readlink` errors. Do not start Phase 7 without explicit approval.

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


