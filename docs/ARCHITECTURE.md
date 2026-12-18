# VentureOS Architecture

Status: MVP phases through Phase 15 are integrated on main. Phase 16 Venture Copilot is under local implementation on `feature/phase-16-venture-copilot`; its database migration is proposed and unapplied.

## Goals and boundaries

VentureOS connects founders, investors, mentors, and talent for discovery, introductions, recruitment, mentorship, and funding discovery. It is not an investment execution, payment, equity-trading, video-conferencing, or automated investment-advice platform.

## Proposed system

```text
Browser
  -> Next.js App Router (server components, server actions/route handlers)
      -> Supabase Auth
      -> PostgreSQL + RLS
      -> Private Storage (signed URLs)
      -> Realtime (authorized messaging/notifications)
      -> Optional RAG service (P2, authenticated request only)
          -> authorized pgvector retrieval
          -> configurable embedding provider / LLM
```

The browser never receives provider secrets or an unrestricted service-role endpoint. Authenticated user context must be carried into every sensitive server operation. RLS is the database enforcement boundary; server-side validation and authorization provide defense in depth.

## Application layers

- Presentation: route-level screens and accessible shared components that preserve Stitch structure and tokens.
- Feature/application: server actions or route handlers with typed inputs, authorization checks, transactions, idempotency, pagination, and consistent errors.
- Domain: status transitions and policies for startups, connections, documents, jobs, applications, bookings, content, notifications, and RAG access.
- Data: Supabase/Postgres repositories, migrations, RLS policies, Storage access, and Realtime subscriptions.
- Background work: asynchronous document extraction/embedding/indexing with visible status and retry behavior; no RAG dependency in P0.

## Authorization model

### Phase 11 funding directory

FR-10 reuses `funding_opportunities` for Admin-curated drafts, published listings, and archives. The public server pages query only published records and expose bounded search and pagination. Admin curation uses a fresh Auth user check, profile role check, field validation, and PostgreSQL RLS. The additive Phase 11 migration, applied only to Testing, separates anonymous published reads from authenticated Admin draft reads, validates HTTPS host shape, and atomically records curation writes in the existing audit table through a private trigger. `funding_tracking` is the one-row-per-user save and personal application-status record; its grant and policy changes allow owner-scoped delete, constrain API updates to `status`, and require a published target for new saves. An official source link leaves VentureOS; external applications are never submitted or confirmed by the platform. Phase 10 verification approvals remain paused.

### Phase 8 jobs and applications

FR-07 uses the existing `jobs`, `applications`, and `documents` tables and private `resumes` bucket. A completed Founder creates draft listings for owned startups, publishes them only while the startup is public, and closes them without deleting application history. Public discovery reads only published listings attached to published startups. A completed Talent uploads a validated PDF to their own private prefix, records it as an active resume, and may submit one application per published job with that resume. The database unique job/talent key is the concurrency boundary. Founder review is limited to applications for owned jobs; status transitions are checked in the database. Talent reads their own applications and tracks updates. A Founder receives access to an active resume only through an application to an owned job; signed URLs are issued by a server route after authorization. Resume removal is denied while an application references the document, preserving applicant evidence. Jobs and applications use server actions with authenticated clients and RLS as the authoritative boundary. No synthetic counts or candidate identities appear in production views.

### Phase 7 private pitch decks

FR-06 and the `pitch_deck_manager` Stitch screen define this milestone. Founder-owned startups may hold private PDF decks in the existing `documents` table and `pitch-decks` bucket. Uploads use a path scoped to the authenticated founder and owned startup, validate PDF content and size, and create document metadata only after Storage accepts the object. Replacement creates a new document and revokes the old one; removal revokes the document and removes its object. Previous grants never transfer to a replacement. Do not render Stitch's sample view counts, slide analytics, auto-unlock modes, NDA claims, or non-PDF data-room files as live features.

Investors may request the current active deck only for a published startup. A narrow authenticated database function exposes only requestable deck ID and request status; storage keys remain hidden until an approved grant permits the document row. Owner decisions and request transitions are constrained by RLS and a database guard. Unpublishing, revocation, expiry, and document replacement stop new viewer access. The signed-view route verifies the current user, role, startup publication, document state, grant and expiry, then asks private Storage for a 60-second URL. A URL already issued can work until its short TTL ends because signing checks permission at creation. No service-role client or unrestricted PDF endpoint is used.

### Phase 13 private messaging

FR-12 reuses the existing one-to-one `conversations`, `conversation_members`, and `messages` tables. Both profiles must be completed, confirmed Founder, Investor, Mentor, or Talent accounts with an accepted connection. A narrowly granted `open_connection_conversation` RPC locks the accepted connection, creates exactly one conversation and both participant rows atomically, and returns the same conversation on retries. Direct client conversation/member writes are denied. RLS limits reads and sends to participants; message inserts bind sender to `auth.uid()`, require the current accepted connection, and validate trimmed text. Messages are immutable after insertion. A member-only RPC records receipts for explicitly supplied message IDs and updates the read cursor. The inbox computes unread state from receipts. The browser subscribes to `messages` inserts for the selected conversation; Realtime publication does not replace PostgreSQL RLS. No service-role credential reaches the browser. Phase 14 may add notification delivery from the existing message data, but this phase emits no new notifications.

### Phase 6 discovery and networking

The PRD's FR-05, FR-15, investor role workflow, and discovery requirements define this phase. Public investor discovery reads completed investor profiles and their public profile fields; it does not invent verification, portfolio, or check-size claims. Startup bookmarks and nonbinding interests require a currently published startup at creation and remain private to the investor. Existing dashboard metrics read those same rows. Connections use one unordered pair, no self-request, and database-enforced actor/status transitions; accepted connections are the later messaging prerequisite, but messaging is not implemented in this phase. Server actions validate the current user and role, while RLS and database guards remain authoritative. An additive migration tightens the existing policies without changing table shapes or unrelated Storage rules.

### Phase 5 startup workflow

Founder startup mutations use server actions with a freshly verified Supabase user and profile, input validation, and owner-scoped writes. PostgreSQL RLS remains authoritative: only a completed founder can insert a draft; an owner may publish/unpublish their own startup, archive it, and restore an archived startup to a private draft. Archived-to-published direct transitions are blocked by a database trigger. Pending and suspended records are outside founder self-service. Public directory and details queries explicitly require published status as well as RLS. Startup logos use a private bucket with owner/published-object SELECT policies and short-lived server-generated signed URLs, so draft logos are not public merely because a Storage path is known. Logo INSERT additionally requires an existing startup owned by the uploader. Existing Stitch exports are visual references and are never modified.

Migration 010 qualifies `storage.objects.name` inside nested logo-policy subqueries. Without qualification PostgreSQL resolves bare `name` to `startups.name`, denying valid owner uploads and evaluating the public read check against the wrong column. Keep the explicit qualification in future policy edits.

Roles are one primary role per account in MVP: Guest, Founder, Investor, Mentor, Talent, Admin. Admin is server-provisioned. Public discovery exposes only published fields. Owners may edit their own resources. Connections gate private messaging. Pitch decks and resumes remain private unless an explicit, current access rule authorizes a short-lived signed URL. Admin does not automatically bypass private deck/message access.

Core authorization invariants:

- A founder can manage only owned or explicitly delegated startup/job resources.
- An investor cannot read a deck or message until the relevant access/connection policy permits it.
- A founder sees applications only for their own jobs.
- A mentor controls only their own availability and bookings.
- A talent user can manage only their own profile, resume, applications, saves, and preferences.
- A notification is readable only by its recipient.
- A message is readable/sendable only by conversation participants.
- RAG retrieval filters by the current user’s permissions before similarity results are passed to the model.

## Reliability and data integrity

Use transactions for connection state changes, access decisions, application uniqueness, booking allocation, notification creation, and moderation/audit mutations. Enforce unique constraints for active duplicate-sensitive records. Prevent overlapping mentor slots and double-booking at the database boundary. Mentorship writes go through the authenticated `manage_mentorship` security-definer RPC with a fixed search path, completed-role checks, an advisory transaction lock, ownership checks, and serialized status transitions. Do not grant authenticated users direct booking or availability writes. Use a public, read-only open-slot RPC to omit slots with active requests from discovery without exposing booking records. Use idempotency for retried mutations and Realtime reconciliation that does not duplicate messages.

Admin verification and report decisions use `admin_resolve_case`, a fixed-empty-search-path SECURITY DEFINER function that rechecks `auth.uid()` and `private.is_admin()`. It locks each case row, enforces a single pending/open-to-final transition, updates supported target state, and writes the audit event plus recipient notification in the same transaction. Direct authenticated updates to moderation tables are revoked; audit reads are gated by an admin-only RLS policy. Public jobs are visible only while their parent startup is published.

## Security and privacy

Enable RLS on every exposed table and Storage object. Keep private buckets private. Validate file type, size, and content; sanitize names/content; rate-limit auth, uploads, and chat; prevent XSS; avoid logging sensitive content. Document backup, deletion, retention, and account export decisions before production. Use synthetic demo records.

## Phase 16 RAG boundary

`/copilot` accepts only confirmed, completed members. PostgreSQL RLS isolates conversation history; authenticated clients cannot read chunks or create assistant messages. A narrowly granted service-role RPC stores an answer only after checking conversation ownership and current citation source/version/permission. Retrieval applies current owner/deck grant/resume application rules before ranking. Saved messages with citations become unreadable if a cited source is revoked, reindexed, or no longer authorized. No provider prompt or document body is logged.

Public sources are admin-curated or fetched from exact HTTPS allowlists. Private pitch decks/resumes require owner registration and explicit, revocable external-processing consent; private indexing is disabled unless both the owner's decision and a server feature flag permit it. Current free-tier policies may allow provider product-improvement use, so external processing remains disabled by default and must be reviewed before enabling. Chat question disclosure is required. Fixed model identifiers prevent silent paid/dynamic fallback. If the explicitly configured no-cost providers are unavailable, Copilot fails closed. SQL migration `20261216024848_phase16_secure_copilot_rag_foundation.sql` is a local proposal only; do not apply until independent review and separate Testing approval.

## Operational requirements

Measure ordinary CRUD p95 latency in a defined demo environment with a target below one second, excluding uploads and AI. Record RAG latency and evaluation results rather than claiming targets are met. CI should run formatting/lint, typecheck, unit/integration tests, authorization tests, and build; E2E covers the release demo workflows.

## Deployment shape

The proposed deployment is Next.js on Vercel with Supabase managed Auth/Postgres/Storage/Realtime. Environment variables are server-side and documented in `.env.example`. A separate Python/FastAPI service is optional and should be introduced only if the approved RAG implementation requires it.

## Phase 14 notification integration

The notification inbox reads recipient-scoped rows under RLS. Narrow authenticated RPCs mark the caller's own notifications read. Fixed-search-path trigger functions derive recipients from workflow records and insert notifications in the same transaction. Admin decision audit reasons remain in protected case and audit records. Private Realtime Broadcast sends an empty invalidation signal to an authorized recipient topic, with periodic refresh for missed events.
