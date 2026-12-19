# VentureOS database schema

The source of truth is the ordered SQL in `supabase/migrations/`.
`src/types/database.types.ts` supplies application-facing TypeScript types.
This is a logical guide, not a substitute for grants and policy definitions.
The repository contains 37 migrations. Testing synchronization was verified
in Phase 20B.2; Production was previously recorded at 19 and remains
unmodified. Check live history before any authorized release.

## Identity and startup records

- `profiles` links to `auth.users` and records role and onboarding state.
  Investor, Mentor and Talent profile tables extend the base profile.
- `startups` records owner, publication state and public details.
  `startup_members` links members to startups. Public access is limited to
  published records; guarded transitions protect archived and moderated rows.
- `documents` records private deck and resume metadata. `document_access`
  tracks deck grants by document and requester with expiry and revocation.
  Storage object access follows the current relationship. Signed URLs have
  a short lifetime.

## Discovery and work

- `connections` uses a unique unordered pair and guarded actor transitions.
  `investment_interests` and `saved_items` are owner-scoped.
- `jobs` belongs to a startup. `applications` links a job, Talent and an
  owned resume. A unique job/Talent pair prevents duplicate applications.
- `mentor_slots` defines availability and prevents overlapping slots.
  `bookings` has a unique active-slot constraint. `manage_mentorship`
  checks participants and serializes transitions.
- `demo_bookings` is a separate Testing-only path. Its guarded RPC shares the
  booking transaction lock and checks for paid orders and active bookings.
  `private.demo_booking_config` defaults off. It never creates a payment.

## Community and moderation

- `funding_opportunities` has draft, published and archived states.
  `funding_tracking` records one owner's status per opportunity.
- `posts`, `comments` and `likes` use authenticated ownership checks.
  Likes are unique per user/post. Removal is terminal for ordinary authors;
  retained content is restricted to authorized moderation. Automatic purge
  is deferred.
- `reports`, `verification_requests` and `audit_logs` are protected.
  Admin resolution is a guarded transaction with audit and notification
  writes. Verification approval remains paused.

## Messaging and notifications

- `conversations`, `conversation_members`, `messages` and
  `message_read_receipts` enforce participant access and immutable sends.
- `notifications` is recipient-scoped. Event keys deduplicate workflow
  delivery; guarded RPCs update only the current recipient's read state.
  Realtime notifications use private Broadcast invalidations.

## Copilot and payments

- `knowledge_sources` stores source identity, visibility, version, status
  and consent. `knowledge_chunks` stores text, page offsets and 768-dimensional
  vectors. Direct client chunk access is denied.
- `copilot_conversations` and `copilot_messages` are owner-scoped.
  Private evidence provenance and quota counters are maintained in the
  private schema. History access rechecks source authorization.
- `razorpay_orders`, `razorpay_events` and `razorpay_webhook_jobs`
  record Test Mode orders, deduplication and durable processing. A paid
  `bookings` row requires a matching captured order. The worker uses
  leases and restricted RPCs.

## Security and operations

RLS is enabled on exposed application tables. Table and column grants restrict
direct writes; fixed-search-path functions perform narrowly scoped
transactions. Private operator tables hold Admin factor bindings, upload
reservations and other security state. Review actual SQL for function
ownership, execution grants and transition details.

Private pitch decks and resumes are kept in private Storage buckets. Avatar
objects are public and owner-bound. Upload reservations, file checks and
cleanup protect managed uploads. Database backups exclude Storage object bytes;
back up both separately. Never seed real private data into a demo database.
