# VentureOS architecture

## System overview

VentureOS is a role-aware startup workspace. The application uses Next.js App
Router, React, TypeScript and Tailwind. Supabase supplies Auth, PostgreSQL,
Storage and Realtime. There is no separate RAG service.

```text
Browser
  |-- Next.js pages, server actions and route handlers
  |     |-- Supabase Auth (verified user and session)
  |     |-- PostgreSQL (RLS, constraints, guarded RPCs)
  |     |-- Storage (private documents, public avatars)
  |     `-- Optional server-side AI providers
  `-- Supabase Realtime (authorized messages and notification invalidations)
```

## Trust boundaries

- The browser receives only the Supabase URL and publishable key. Server-only
  modules hold privileged keys and provider credentials.
- Server actions validate inputs and obtain the current Auth user. Database
  policies, grants, triggers and constraints also enforce authorization on
  direct API calls. TypeScript types do not grant permissions.
- Profiles have one primary role. Onboarding cannot select Admin. A trusted
  operator binds a verified TOTP factor; privileged Admin access requires a
  matching live AAL2 session. Admin status does not grant general access to
  private messages or documents.
- Public directories filter to published records. Deck and resume viewers
  recheck current relationships and issue 60-second signed URLs. A previously
  issued URL can remain usable until expiry. Avatars are public by design.

## Workflow boundaries

- Founder startup and job mutations are owner-scoped. Investors can request
  active decks; owners decide access. Talent applications require owned resumes
  and published jobs. Unique keys prevent duplicate applications and saves.
- Connections use an unordered unique pair. Accepted connections gate private
  one-to-one messages. Read receipts apply to explicitly selected messages.
- Mentorship transitions use guarded RPCs and a shared transaction lock.
  Paid fulfillment requires a captured order. The separate free demo path
  requires both a Testing-only server switch and an operator database switch.
- Community writes require membership and ownership. Removed content stays
  removed. Admin moderation is transactional with audit and notification
  records. Verification approvals remain paused.
- Notifications are recipient-scoped. Workflow triggers derive recipients;
  private Broadcast signals invalidate the inbox without sending message
  bodies or evidence. Read-state RPCs derive the recipient from Auth.

## Copilot

Approved sources are indexed into versioned chunks with page references and
`gemini-embedding-001` vectors of 768 dimensions. Retrieval checks current
source access before similarity ranking. Saved answers retain evidence
provenance; access is checked again when reading history. Follow-up requests
retrieve fresh evidence rather than passing old answers into the model.
Retrieved text is untrusted. Citation IDs must belong to the retrieved set.

Optional generation uses Gemini, Groq and OpenRouter with explicit free-tier
configuration, bounded timeouts and fallback for transient failures. External
processing is off by default; private external processing remains disabled.
Provider availability and quotas can change. Previously displayed text cannot
be recalled after a grant is revoked.

## Payment boundary

Razorpay integration is Test Mode only and disabled by default. The server
sets the INR 49 consultation price. Checkout and raw-body webhook signatures
are checked; valid webhook events are persisted before acknowledgement.
A supervised worker leases and retries jobs. Fulfillment checks captured
status, order, amount, currency and ownership, with uniqueness guards.
Genuine provider webhook delivery remains unverified.

## Operations

CI runs lint, nonincremental typecheck, Node tests and a production build.
SQL regression suites are rollback-only. Test evidence and limitations are
recorded in [PROGRESS.md](PROGRESS.md). Production remains unapproved; see
[the deployment guide](PHASE_20_DEPLOYMENT_GUIDE.md) for backup, SMTP,
OAuth, provisioning and release gates.
