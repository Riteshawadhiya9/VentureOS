# VentureOS Database Schema

Status: Logical reference through Phase 15 Testing validation. Phase 16 schema below is proposed in unapplied migration `20261216024848_phase16_secure_copilot_rag_foundation.sql`.

## Phase 4A implementation decisions

The approved foundation uses one primary role per user. New profiles default to `talent`; a user may select founder, investor, mentor, or talent during later onboarding, but cannot set `admin`. Admin provisioning requires a trusted SQL operation. Public read policies expose published listings; private documents, applications, messages, and moderation records require relationship checks. File paths begin with the owning user UUID and sensitive buckets remain private. Versioned migrations are additive and seed data is separate from production migrations.

## Conventions

- PostgreSQL via Supabase; UUID primary keys; UTC `timestamptz` values; `created_at`/`updated_at` where relevant.
- Foreign keys are explicit. Use `ON DELETE` behavior deliberately and document retention exceptions.
- RLS is enabled on every exposed table. Default is deny; policies are role- and relationship-aware.
- Status values should be database-constrained enums or checked text values with documented transitions.
- Add indexes for public discovery filters, ownership, membership, recipient/time queries, and foreign keys.

## Identity and profiles

`profiles`: `user_id PK/FK auth.users`, `role` (founder/investor/mentor/talent/admin), `name`, `bio`, `location`, `avatar_path`, `onboarding_status`, public/private profile fields, timestamps. The role is never accepted from an untrusted self-service admin input. Phase 4C adds a shared optional `location` (maximum 120 characters) and locks role/onboarding status once onboarding is complete for ordinary API users.

`investor_profiles`: `user_id FK`, thesis, stages, sectors, geography, check-size fields, verification state.

`mentor_profiles`: `user_id FK`, expertise, bio, rate/free status, availability metadata, verification state.

`talent_profiles`: `user_id FK`, skills, experience, location, preferences, resume reference.

## Startup, documents, and access

`startups`: `id`, `owner_id`, unique `slug`, name, description, industry, stage, location, status, funding goal, currency, public fields, timestamps.

Phase 5 adds optional `tagline` (160 characters), `website` (HTTPS URL), and `team_size` (positive integer up to 100000). Founder self-service transitions are draft ⇄ published and draft/published → archived; archived → draft restores a venture. Pending and suspended remain outside that workflow. The `startup-logos` bucket is private. Read permission is limited to the owner or a logo referenced by a published startup, and the application issues short-lived signed image URLs after that check. Migration 010 qualifies Storage object paths in nested policy expressions; Migration 011 adds archive/restore.

`startup_members`: `startup_id`, `user_id`, `member_role`; unique pair.

`documents`: `id`, `owner_id`, nullable `startup_id`, storage key, type, visibility, status, size/content metadata, timestamps.

`document_access`: `document_id`, `requester_id`, status, decision actor, `expires_at`; unique document/requester pair. Signed URL issuance is a server-side action after policy evaluation.

Phase 7 uses those existing tables and the private `pitch-decks` bucket. The additive migration tightens deck insertion to a completed Founder, an owned draft/published startup, PDF metadata, and a path under the founder/startup IDs. Storage upload, owner read, and removal use the same owner path; an Investor Storage read requires an active deck, a published startup, and an approved unexpired grant. A narrow authenticated function returns only deck ID/request state for eligible Investors and another creates or reopens a request without exposing the storage key. Requests are unique by deck and requester. The guard permits Investor re-request after denial/revocation/expiry and Founder pending → approved/denied or approved → revoked decisions, while preserving immutable participants. A replacement is a new document; the former document is revoked and its grants do not transfer. Removed document metadata remains revoked for audit, while the private object is deleted. Existing 60-second signed URLs may outlive revocation until expiry.

## Connections and interest

Phase 6 migration 012 tightens existing RLS and adds transition guards without changing table shapes. Startup bookmarks require a completed Investor and a currently published startup on INSERT; owners may remove previously saved items after unpublish. Investment interest can be created or reactivated only for a published startup, remains private to the investor, and cannot be reassigned. A connection request requires two distinct onboarded members. Only the recipient may accept/decline a pending request, only the requester may cancel it, and the original requester may reopen a declined/cancelled request. The unique unordered pair prevents duplicate opposite-direction requests. No accepted connection can be silently changed through this phase's self-service flow.

`connections`: requester/recipient IDs, status, timestamps; enforce no self-request and one unique unordered pair. Statuses: pending, accepted, declined, cancelled, blocked as policy requires.

`investment_interests`: `investor_id`, `startup_id`, nonbinding status and timestamps; unique investor/startup pair.

## Jobs and applications

`jobs`: `id`, startup ID, owner/creator context, title, description, skills, type, location, compensation metadata, status, timestamps.

`applications`: job ID, talent ID, resume document ID, status, cover note, timestamps; unique job/talent pair. Authorization restricts applicants to their own records and founders to jobs they own.

Phase 8 migration 016 constrains listing fields, permits only completed Founders to draft owned startup roles, and requires a published startup for public job reads/publication. Closed jobs cannot reopen. Applications require a completed Talent account, an owned active PDF resume, and a published job at a published startup; an insert trigger locks the job and startup while accepting an application. The existing unique job/talent key prevents concurrent duplicates. Only the startup owner may update application review status; rejected and withdrawn states are final. Resume documents are private to the Talent owner and Founders with a linked application. Removal is blocked while any application references the resume. The `resumes` bucket remains private; owner upload/read/cleanup and linked Founder read are explicit RLS policies. Viewing routes issue 60-second signed URLs after checking the authenticated relationship.

## Mentorship

`mentor_slots`: `id`, mentor ID, start/end timestamps, status; check start < end and enforce no overlap for published slots. A slot remains published while requested/accepted so the mentor can manage it; public discovery uses a read-only RPC that excludes active reservations.

`bookings`: `id`, slot ID, requester ID, status, meeting metadata, timestamps; unique active booking per slot. Authenticated direct writes are revoked. `manage_mentorship` serializes slot creation, requests, decisions, cancellation, and completion in a transaction; it checks completed role onboarding, participant ownership, role-specific transitions, and participant overlap before confirming a session. Cancellation and decline release the active-slot constraint. Keep public booking reads denied; `get_open_mentor_slots` returns only future, unreserved slots for completed public mentor profiles.

## Funding, community, and saves

`funding_opportunities`: ID, title, official HTTPS source URL, eligibility/program summary, deadline, draft/published/archived status, source/version reference. Only Admin may write. Public reads include published rows only; the Phase 11 additive migration, applied only to Testing, separates anon reads from authenticated Admin draft reads, strengthens URL host format validation, and audits curation writes through a private trigger. Admins still verify that a source domain is official before publication.

`funding_tracking`: user ID, opportunity ID, personal status (`saved`, `planning`, `applied`, `closed`), timestamps; unique pair. The Phase 11 migration makes this the single save/status record, grants owner-scoped unsave, limits API updates to `status`, and permits new saves only for published opportunities. `applied` is a user's personal report of an external action; VentureOS does not submit applications.

`posts`: author ID, text body, status, timestamps. Phase 12 enforces authenticated-only direct reads, owner edits and terminal soft removal, and a transition guard in Testing; Admin report moderation remains a separate audited RPC. Removed content is retained for author/Admin moderation and dispute review and has no automatic purge rule.

`comments`: post ID, author ID, text body, status, timestamps. Phase 12 enforces published-parent creation, owner edits and terminal soft removal in Testing, and hides comments under removed parents from unrelated readers.

`likes`: post ID, user ID; unique pair. Phase 12 enforces a published-parent insert check and authenticated-only reads for visible posts in Testing.

`saved_items`: user ID, entity type, entity ID; unique combination and server validation that the target exists/is eligible.

## Messaging and notifications

`conversations`: ID, unique accepted `connection_id`, created timestamp. Phase 13 opens a one-to-one conversation through an authenticated locking RPC and creates both members atomically; duplicate opens return the same row.

`conversation_members`: conversation ID, user ID; unique pair and `last_read_at` cursor. Members alone can read membership. Direct API writes and reassignment are denied; a member-only RPC updates the cursor.

`messages`: conversation ID, sender ID, text body (1–10,000 trimmed characters), client idempotency UUID required for new API inserts, timestamp. A unique conversation/sender/client-key index handles retry duplicates. Inserts require an accepted connection, current membership, and caller-owned sender ID. Participant-only RLS protects reads, messages cannot be edited/deleted by API users, and Realtime publication is limited to this table with the same SELECT RLS check.

`message_read_receipts`: message ID and recipient user ID form the primary key, with a read timestamp. Only the recipient can read their receipts. The authenticated read RPC creates receipts for explicitly supplied message IDs.

`notifications`: recipient ID, type, entity ID, read timestamp, payload, timestamps. Only the recipient can read/update read state.

## Administration and audit

`reports`: reporter, target type/ID, reason, status, moderator, resolution.

`verification_requests`: actor/target, type, submitted evidence reference, status, decision reason, timestamps.

`audit_logs`: append-only actor, action, target, metadata, timestamp. Privileged mutations must create audit entries without exposing private content in logs.

Phase 10 adds `startups.verified_at` and a narrowly granted `public.admin_resolve_case` transaction. Verification targets use the existing startup, investor-profile, and mentor-profile verification timestamps. Report resolution may suspend a published startup, close a published job, or remove a published post/comment; dismissal leaves content unchanged. The RPC locks the case row, accepts only pending/open states, updates the case and target, inserts an audit event, and notifies the requester/reporter atomically. Authenticated direct updates to reports and verification requests are revoked. Audit log reads are admin-only under RLS; clients have no write grant. The jobs public-read policy requires the parent startup to remain published, so suspension also hides its public jobs.

## Phase 16 Copilot schema proposal (unapplied)

`knowledge_sources`: source kind, visibility, owner/document/source URL, publication and ingestion state, version/hash, embedding model, creation actor, and private-source external-processing consent actor/time. Source identity is immutable; revoked/deleted sources cannot be reactivated. Owner revocation deletes indexed chunks. The proposal supports public curated text/PDF and private active pitch decks/resumes only.

`knowledge_chunks`: source/version, stable chunk order, page and character offsets, text, `extensions.vector(768)`, and fixed `gemini-embedding-001` model. HNSW cosine index is used for bounded retrieval. Direct API access is denied. A service-only atomic index replacement validates source version, owner consent, chunk limits and dimensions.

`copilot_conversations` and `copilot_messages`: owner-scoped history; authenticated users may insert only their own user messages. Assistant output is saved by a service-role-only RPC that rechecks conversation owner and current citation access/version. RLS also hides messages whose cited evidence is no longer available. Messages are immutable to API roles. A database trigger applies atomic per-user message quotas, including direct API inserts. The proposal excludes Copilot tables from Realtime publication.

`private.copilot_request_quotas`: private per-user rolling minute and UTC-day counters. API roles have no direct privileges; a SECURITY DEFINER quota function derives the actor from `auth.uid()` and locks the user row. Limits are MVP abuse controls, not a distributed provider billing guarantee.

The migration requires the Supabase `vector` extension in the `extensions` schema and 768-dimensional Gemini embeddings. It is not applied to Testing or Production. SQL regression coverage is draft only and has not been run against PostgreSQL. Fresh environment compatibility and RLS behavior require review and Testing validation before use.

## RLS test matrix

At minimum test: guest vs published/draft startup; owner vs other founder edit; investor vs unauthorized deck; founder vs unrelated applications; mentor vs another mentor’s slots; participant vs non-participant messages; recipient vs non-recipient notifications; ordinary user vs admin functions; authorized vs revoked/deleted RAG document.

## Migration policy

Migrations are sequential, reviewed artifacts. Never rewrite an applied migration. Destructive changes require human approval, backup/rollback reasoning, and an updated schema document. Seed data must be clearly synthetic and separate from production migrations.

## Phase 14 notification controls

The additive migration adds a unique recipient/event key, a stable paging index and an unread index. Direct API writes are revoked. `mark_notification_read` and `mark_all_notifications_read` derive the recipient from `auth.uid()`. Workflow triggers cover connections, bookings, applications, pitch-deck access and messages. Existing admin decisions remain the sole moderation producer, with free-text reasons excluded from notification payloads. The migration is applied and validated on Testing only. Production remains at 19 migrations.
