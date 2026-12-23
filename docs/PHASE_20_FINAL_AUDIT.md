# Phase 20A — Final project audit

## Scope and evidence

Baseline `cc7ef778cbafb9aeace63fe787720acfb171d009`, tag `phase-19-complete`. The audit branch is `feature/phase-20-final-audit`. This is a local source and test review. No hosted database, provider payment, AI inference or deployment was used for this audit.

PASS below means the stated local check or source inspection passed. Historical Testing evidence is identified separately. UNVERIFIED means it was not established in this audit. Production readiness remains **NO-GO**.

## Role and workflow review

| Area | Finding | Evidence and boundary |
| --- | --- | --- |
| Guest and authentication | PASS, source and unit checks | Public discovery uses published records; protected paths use the verified Supabase user. `src/lib/supabase/middleware.ts`, `src/app/auth/callback/route.ts` and `src/lib/auth/routing.ts` cover session refresh, callback exchange and safe local redirects. Password and Google flows remain available. Live email delivery and OAuth configuration are UNVERIFIED. |
| Founder | PASS, source review | Startup ownership and status controls, private deck access, job management and application review use scoped actions and RLS. See `src/app/dashboard/startups/actions.ts`, `src/app/dashboard/jobs/actions.ts`, `src/app/api/pitch-decks/[id]/open/route.ts` and Phases 5–8 migrations. |
| Investor | PASS, source review | Published discovery, owned tracking and connection rules apply. Deck access requires an active, unexpired owner-approved grant and published startup. Signed URLs last 60 seconds and may remain usable until expiry after revocation. See the deck open route and Phase 7/11 migrations. |
| Mentor | PASS, source review | Availability and booking management are scoped to the mentor; public slot discovery excludes active reservations. See Phase 9 migrations and `src/app/bookings/page.tsx`. New booking creation is blocked under the default payment configuration. |
| Talent | PASS, source review | Applications use owned active resumes and published jobs. Resume opening requires ownership or an application to a Founder-owned job. See `src/app/api/resumes/[id]/open/route.ts` and Phase 8 guards. |
| Community and messaging | PASS, source review | Phase 12 restricts writes and terminal removal and locks parents for comment/like insertion. Phase 13 requires current accepted connections and participant-only access; Admin has no general private-message access. See the Phase 12–13 migrations. |
| Notifications and dashboards | PASS, source review | Recipient-scoped rows and read-state operations, private Broadcast authorization and workflow notifications are defined in Phase 14. Dashboard queries use authorized records. Full production delivery and all external workflow combinations remain UNVERIFIED. |
| Admin | PASS, source review | Phase 15 requires an operator-bound verified TOTP factor and a matching live AAL2 session through `private.is_admin()`. Administrative mutations use guarded RPCs. Phase 10 verification approvals remain paused; rejection and report moderation remain available. Provisioning requires a trusted database operator. |
| Profile photos | PASS, local and prior Testing evidence | Phase 19 validates MIME/signature and 1 MiB size, uses managed uploads and owner-bound references, and cleans up replacements. Google import is opt-in and host-restricted. Avatars are public by design. Signature checking is not full image decoding. Testing previously passed live upload, cross-owner denial, concurrency and Google import. |

## Database, APIs and security

- PASS, local replay — all 36 migrations replayed against isolated PGlite PostgreSQL/pgvector with modeled Supabase schemas. RLS, grants, triggers and narrowly granted functions were reviewed across the sensitive workflows. This model does not establish managed Auth, Storage, Realtime or independent-session behavior.
- PASS, source review — Storage uploads use Phase 15 reservations and server-only operator access; private deck/resume downloads use caller authorization and short-lived signed URLs. Direct API writes to managed buckets are restricted. Avatar storage is public and separate from private document buckets.
- PASS, source review — `src/app/api/payments/razorpay/webhook/route.ts` bounds and verifies raw-body HMAC before durable enqueue. The internal worker requires a separate bearer secret and uses leased, retryable jobs. Payment fulfillment rechecks captured status, order, INR 49 amount and ownership through service-only RPCs. Database uniqueness protects duplicate fulfillment.
- PASS, source scan — no recognizable credential patterns in tracked files; only `.env.example` is tracked. Local environment files are ignored. The scan is pattern-based and does not prove the absence of every possible secret. Server-only modules hold operator keys; public variables must contain only the Supabase URL and publishable key.
- PASS, source review — Copilot retrieval and saved answers recheck current source access and provenance. The generation adapter filters to public evidence, checks consent and free-tier flags, and uses bounded fallback. Private external document processing remains disabled. Embeddings use `gemini-embedding-001` at 768 dimensions.
- UNVERIFIED — no provider requests were made. Prior Gemini generation unavailability and incomplete live provider coverage remain limitations. Provider free allowances, billing status, model availability, privacy terms and actual end-to-end answer quality require a fresh approved check before enablement.
- UNVERIFIED — current hosted RLS/grants, Auth settings, Security Advisor results and production migration drift were not queried. Prior Testing validation recorded 36 synchronized migrations; the last recorded Production count is 19. These counts are historical and must be reconfirmed at a separately approved release gate.

## Failures and release blockers

| Classification | Status | Action |
| --- | --- | --- |
| High operational / security gate | UNVERIFIED | Independent human security review, explicit owner approval, production Auth/MFA provisioning and verified backup/restore are outstanding. AI review does not replace human review. |
| High operational / delivery | UNVERIFIED | Genuine Razorpay webhook delivery was never confirmed. Existing captured Testing payments and bookings remain linked for reconciliation. Keep payments disabled and do not create more payments for this audit. |
| Functional limitation | FAIL for new booking with default settings | The Phase 18 trigger requires a captured payment for new bookings, while `razorpayTestConfig()` requires Testing-only keys and explicit enablement. With payments disabled, new consultations cannot be booked. Existing booking history remains available. A future decision is needed on a separately reviewed free-booking or approved payment flow. |
| High release gate | UNVERIFIED | Production custom SMTP, sender authentication, signup/recovery delivery, OAuth redirect allowlists, trusted Admin MFA and production smoke tests have not been verified. |
| Medium operational | UNVERIFIED | No production hosting, scheduled worker, alerting or restore drill is established. Confirm safe zero-cost operating limits before any deployment. |
| Medium test limitation | UNVERIFIED | The historical Phase 9 open-slot test assumes a pinned slot is reserved; the prior live check found it available and unreserved. Update the isolated test fixture before relying on that assertion in a clean environment. |

## Checks executed

| Check | Result |
| --- | --- |
| Lint, nonincremental TypeScript | PASS |
| Node tests | PASS, 73/73 |
| Production build | PASS, existing Supabase Edge Runtime warnings |
| npm audit | PASS, 0 reported vulnerabilities in the current lockfile at audit time |
| Isolated SQL replay | PASS, 36 migrations |
| Phase 16 SQL | PASS, 63/63 |
| Phase 18 payment and webhook SQL | PASS, payment script and 17/17 webhook assertions |
| Phase 19 SQL | PASS, 11/11 |
| Git diff check | PASS |
| Live multi-session, browser and provider checks | UNVERIFIED in this audit; see prior Testing records in `PROGRESS.md` |

## ₹0 feasibility

A small noncommercial academic demo may fit Vercel Hobby and Supabase Free. Vercel Hobby is restricted to personal noncommercial use; verify eligibility and usage caps before connecting a project. Supabase Free has limited database/storage/egress capacity, can pause after inactivity and has no automatic daily backups. Export database backups manually and back up Storage bytes separately. GitHub Actions private-repository usage consumes included allowance; retain the existing zero-spend cap and stop when exhausted.

Default Supabase SMTP is restricted to team addresses and is unsuitable for general launch. A genuinely free custom SMTP option and sender-domain verification must be established before launch. The Razorpay worker requires a supervised execution mechanism; do not assume a free hosting schedule meets retry needs. External AI is optional, free quotas are not guaranteed and no billing or paid fallback may be enabled. No paid account or deployment was created.

Official references — [Vercel Hobby terms](https://vercel.com/legal/terms), [Vercel limits](https://vercel.com/docs/limits), [Supabase pricing](https://supabase.com/pricing), [database backups](https://supabase.com/docs/guides/platform/backups), [Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage).

## Phase 20B plan

1. Reconcile the stale Phase 9 test using isolated fixtures; decide whether disabled new bookings are acceptable for the demo. Any database change requires a new reviewed migration and separate Testing approval.
2. Confirm the intended zero-cost hosting eligibility, quotas, SMTP sender and backup/restore process. Keep production unmodified until the owner approves each operational gate.
3. Obtain independent human review of the release revision and security boundaries. Refresh read-only advisor, migration and privilege preflight evidence under separate authorization.
4. Define a controlled smoke-test plan for all roles, MFA, private files, notifications and mobile layouts. Keep Razorpay disabled and private external AI processing disabled.
5. Submit the release decision for owner approval. A deployment or migration is a separate action and is outside Phase 20A.

## Phase 20B — Final fixes and E2E verification

### Evidence and limits

The local app and synthetic API checks were pinned to VentureOS-Testing
`<testing-project-ref>`. Payments and private external processing remained disabled.
No Production connection, migration, deployment or billing change was made.

| Workflow | Result |
| --- | --- |
| Password login and role dashboards | PASS for Founder, Investor, Talent and Mentor in separate browser contexts. All 26 selected role routes returned HTTP 200 with headings. Talent dashboard had no horizontal overflow at 390, 768 or 1440px. |
| Signup and Google OAuth | UNVERIFIED in this run. Phase 17 recorded successful manual OAuth, onboarding and session checks. New email delivery and live Google consent were not retested. |
| Startup and investor interest | PASS through authenticated Testing APIs for synthetic startup publication, discovery and interest. |
| Private pitch deck | PASS for upload, request, approval, outsider denial, signed URL and revocation. Previously issued URLs may remain valid until their 60-second expiry. |
| Jobs and applications | PASS for synthetic internship publication, private resume attachment, application, duplicate denial, review, recipient notification and outsider denial. |
| Messaging and notifications | PASS for a new synthetic connection, participant send, duplicate denial, outsider denial, unread count, read receipt, notification and participant Realtime delivery. |
| Mentor consultations | PASS for dashboard and booking-history navigation. New bookings remain blocked with payments disabled. No payment was initiated. |
| Admin and MFA | PASS for password authentication and AAL1 denial by the protected RPC. The owner confirmed the Admin dashboard opened after MFA. A synthetic report was resolved and its post removed, with one audit record and one recipient notification. |
| Copilot | PASS for bounded synthetic Gemini embedding (768 dimensions), Gemini generation and Groq generation with a citation. OpenRouter free-tier key check passed; its free router returned HTTP 429. Live UI grounding and the full evaluation were not rerun. Private external processing stayed disabled. |
| Profile photos | PASS for local SQL and source checks. Live Google photo import and cross-device persistence were not repeated; Phase 19B recorded Testing validation. |
| Backup and restore | PASS for an isolated synthetic PGlite database dump and restore with 36 migrations, matching profile, startup, document and policy counts and a 768-dimensional vector. This is not a hosted Supabase restore drill and excludes Storage object bytes. |
| Razorpay webhook | UNVERIFIED. No additional payment or webhook delivery was initiated. Linked historical test records remain for reconciliation. |

Synthetic Testing resources were removed through the appropriate Storage API
and exact record identifiers. Read-only follow-up counts found zero matching
Phase 20 startup, job and message fixtures. The synthetic moderation post,
report and notification were removed; its audit record was retained.
The test did not modify existing profiles. SQL role simulation and browser route checks do not replace live
OAuth, MFA moderation, Storage restore or provider delivery checks.

### Original free demo booking proposal — superseded by Phase 20B.1

Keep the existing paid booking trigger and captured-payment checks intact.
Propose a separate additive migration and a narrowly granted demo booking RPC
with a database-controlled switch disabled by default. Only a trusted operator
may enable it in the explicitly identified Testing project. The application
also requires an explicit Testing-only server flag. No browser-supplied
environment or payment claim can enable the path.

Use a separate demo reservation table with immutable provenance and an explicit
demo label. The RPC derives the requester from `auth.uid()`, verifies confirmed
onboarding and permitted roles, locks the mentor slot, and checks future
availability and both paid and demo reservations. A shared slot-lock protocol
must cover paid fulfillment and demo reservations to prevent double booking.
Enforce uniqueness and owner-only access. Create the reservation and recipient
notification in one transaction. Cancellation and mentor decisions require
participant authorization. Never create a Razorpay order, claim a capture or
insert a fake paid booking. Disabling the switch blocks new demo reservations
while preserving authorized access to existing history.

Before implementation, review the shared-lock interaction with Phase 18,
notification integration and the proposed migration. Require rollback-only
authorization and concurrent-session tests, followed by separately approved
Testing deployment. This was the original proposal. The separately approved implementation and Testing validation are recorded below.

### Operational gates and verdict

- PASS — lint, nonincremental typecheck, 73/73 Node tests, production build and
  diff check. Build retains existing Supabase Edge Runtime warnings. npm audit
  reported zero vulnerabilities at check time.
- PASS — isolated SQL replay and regression suites for Phases 9–16, 18 and 19
  with modeled Supabase schemas. Phase 10 passed 63 regression and 14 cleanup
  checks, Phase 11 passed 22 and 4, Phase 12 passed 52 and 4, Phase 13 passed
  27 and 4, Phase 16 passed 63, Phase 18 webhook passed 17, and Phase 19 passed
  11. Phase 9 open-slot fixture-dependent and multi-session checks were not
  rerun in this single-session model.
- UNVERIFIED — production custom SMTP and sender-domain delivery, trusted
  Admin provisioning and MFA recovery, hosted database and separate Storage
  restore, OAuth allowlists, hosting eligibility and production smoke tests.
  Supabase default SMTP is restricted and unsuitable for general delivery.
  Free database backups require manual exports and Storage bytes need separate
  backups. See [SMTP](https://supabase.com/docs/guides/auth/auth-smtp),
  [MFA](https://supabase.com/docs/guides/auth/auth-mfa/totp) and
  [backups](https://supabase.com/docs/guides/platform/backups).
- Demo **CONDITIONAL GO** for the verified nonpayment flows. New consultations
  require approval and validation of the proposed demo path or remain disabled.
  OpenRouter is rate limited and live OAuth and email delivery require
  manual confirmation for release.
- Production **NO-GO** until the operational gates, independent human review
  and explicit release authorization are satisfied. Genuine Razorpay webhook
  delivery remains unverified and payments remain disabled.

## Phase 20B.1 — Testing-only free demo bookings

Implemented an additive migration `20261219000000_phase20_free_demo_bookings.sql`.
The separate demo table never creates a payment or paid booking. Existing captured
payment guards remain active. Requests use authenticated, confirmed, onboarded
participants, the shared payment/mentorship transaction lock, slot locks and
an active-slot unique index. Paid checkout and slot withdrawal reject conflicts.
Demo decisions and notifications are transactional. Participants can cancel
existing requests even after new requests are disabled.

Both switches default off. After separate Testing migration approval, set
`DEMO_BOOKING_ENABLED=true` only in the Testing server environment with the exact
Testing Supabase URL and Razorpay disabled. A trusted database operator must
separately enable `private.demo_booking_config` in Testing. Never enable it in
Production. Disable the database switch to stop new requests. The server flag
also hides the demo UI. No remote migration or activation was performed.

Isolated PGlite migration replay, demo authorization/cancellation/notification
checks and the paid-booking regression passed. Independent-session concurrency
remains unverified in this single-session environment and requires a separately
approved PostgreSQL validation before Testing activation. Production remains
NO-GO.

Phase 20B.1 local lint, nonincremental typecheck, 73 Node tests, production
build and diff check passed. The build retained existing Edge Runtime warnings.

### Phase 20B.2 — Free demo booking validation

- The approved additive migration is applied to VentureOS-Testing only, with 37 synchronized versions and no pending migrations. Production was untouched.
- Independent PostgreSQL sessions passed simultaneous free reservations and both paid/free orderings. Cancellation restored availability and generated one notification. Direct forged inserts were denied.
- The live Testing rollback-only suite passed booking, cancellation, duplicate, outsider and paid-path isolation assertions. A separate authenticated API test temporarily enabled the database switch and verified booking, duplicate and outsider denial, cancellation, and exactly one notification per action. Scoped cleanup removed the synthetic slot, booking and notifications.
- Phase 9 mentorship and slot security and Phase 18 payment and webhook rollback regressions passed. The database switch was disabled afterward, the application flag remained off, and Razorpay remains disabled. The demo UI was not exercised live.

## Phase 20E.1 — Proposed booking corrections

The additive migration `20261219073555_phase20_booking_overlap_guards.sql`
qualifies the demo slot policy and excludes active demo reservations from
the raw-slot availability helper. Participants retain history access.

A shared transaction lock and private guards check both participants against
requested/accepted paid and demo bookings and unexpired checkout holds.
Reserved slot times and mentors cannot be changed. Late conflicting captures
are retained for review without creating a booking. Existing payment
verification, authorization and notifications remain in place.

Local PostgreSQL 17 independent-session tests passed demo/demo, paid/demo
and demo/paid races. Rollback tests cover access, overlap, adjacent slots,
cancellation, reuse and late capture. The full migration replay and regression
suites passed in isolated PostgreSQL/pgvector.

The concurrency harness `scripts/phase20-booking-concurrency.mjs` requires a
disposable loopback PostgreSQL database named `ventureos_phase20_test` with the
full schema and migrations applied. Set `PHASE20_LOCAL_PORT` if needed and
run `node scripts/phase20-booking-concurrency.mjs`. It uses synthetic fixtures
and restores the demo switch. Never point it at a hosted database.

The corrective migration has not been applied remotely. Review existing
overlapping reservations and active checkout holds before a separately
approved Testing deployment. Existing rows are not rewritten. Keep all
booking and payment modes disabled until validation is approved.
