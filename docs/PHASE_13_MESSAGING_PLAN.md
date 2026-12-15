# Phase 13 — Private Messaging & Real-Time Chat

Status: Implemented on `feature/phase-13-messaging`, based on Phase 12 merge `e9fba622099baef2ddc0917602d45d8163ce328b`. The migration is validated on VentureOS-Testing only. Production deployment remains separately gated.

## MVP scope

- `/messages`: participant-only inbox showing the other accepted connection, newest message, timestamp, and exact unread count. Inbox pagination uses a stable `(created_at, conversation_id)` keyset.
- `/messages?conversation=<uuid>`: latest 50 messages; text-only send and receive; realtime INSERT subscription without reload. Older history uses a stable `(created_at, id)` keyset and deduplicates rows while preserving scroll position.
- Accepted connections are the sole eligibility prerequisite, as specified by PRD FR-12. Both profiles must be complete platform roles (Founder, Investor, Mentor, Talent). Admin and Guest cannot message. Starting a conversation is idempotent and inserts both participant rows atomically.
- Message text is trimmed and limited to 10,000 characters. Stable client UUIDs make retries idempotent. Unread counts include messages without a per-message receipt, independent of preview/history page limits. Receipts are recorded only for message IDs currently loaded by that participant.
- No group chat, files, calls, AI chat, external provider, or message notification dispatch. The inbox data contract can later feed Phase 14 notifications.

## Security boundary

The new migration keeps RLS and grants participant-only SELECT on conversations and messages; each participant can read only their own membership/read-cursor and receipt rows. Users cannot directly create conversations/membership or forge receipts. `open_connection_conversation` locks and verifies the accepted connection and both profile eligibility before atomically creating one conversation and its two members; the existing unique `connection_id` constraint prevents duplicates. Fixed-search-path, postgres-owned SECURITY DEFINER functions recheck both complete member roles, confirmed accounts, membership, and current accepted status. Message INSERT requires caller sender identity, a non-null unique retry key, current eligibility, and trimmed body limits. Send and read operations lock connection/conversation rows consistently; sends set `created_at` only after acquiring their shared locks, while read operations receipt only explicitly supplied visible message IDs. Unseen and late-committing messages remain unread. Realtime is enabled only for messages and uses the same participant/eligibility SELECT policy. Admin has no bypass.

## Database migration

`20261214221658_phase13_private_messaging_security.sql` was created with pinned local Supabase CLI 3.6.0. It adds a read cursor and per-message receipts, supporting indexes, narrow policies and grants, three authenticated RPCs, an eligibility helper, a connection/read-locking send trigger, an immutable message trigger, effective privilege checks, and guarded publication membership. Testing has 30 synchronized migrations and a zero-pending dry run. Production remains at 19 migrations.

## Regression and acceptance

The rollback-only SQL suite passed 27 regression cases and four cleanup assertions in Testing. It covers authenticated Admin and ordinary outsiders, pending/declined connections, incomplete/unconfirmed profiles, forged sender/membership, duplicate conversation/message guards, private receipts, 502 unread messages, recipient-only cursor updates, simulated revocation, and lock-order assertions. Independent requests verified concurrent opens, duplicate retries and read/send isolation. Browser testing verified bidirectional delivery and responsive widths. A 27-conversation fixture verified inbox pagination and direct links beyond the first page. Authenticated ordinary outsiders received no filtered or unfiltered Realtime events while a participant received the test event. All synthetic fixtures were removed.

The Phase 6 guard permits pending requests to be cancelled, declined or accepted and permits retry after cancellation or decline. Accepted connections are terminal. The rollback-only regression simulates an operator status change to check revoked access. An overlapping operator deletion probe timed out before commit; post-deletion denial passed. A definitive concurrent accepted-to-revoked status transition cannot be tested through the supported lifecycle. A future revocation feature needs a separately reviewed lifecycle change and race testing.

## Limits and deferred work

Realtime is a delivery mechanism; RLS remains the data boundary. Inbox pages contain 25 conversations; accepted-connection shortcuts remain capped at 100. History and conversation visibility are denied when connection status or profile eligibility changes. Founder and Investor browser acceptance remains deferred until valid Testing accounts are available. Message retention and Phase 14 notification dispatch are deferred; no automatic purge is configured. `.env.testing.local` is Git-ignored. `scripts/testing-account-browser.mjs` provides isolated Playwright contexts with login/logout/switch/open/list operations and simultaneous sessions. Keep credentials private. The harness rejects non-local app hosts or Supabase URLs other than the VentureOS-Testing project.

## Dependency audit (2026-12-15)

Live `npm audit` reported one moderate Next.js advisory and one high PostCSS advisory. The path is `next@15.5.29 -> next/node_modules/postcss@8.4.31`; the app's direct PostCSS `8.5.34` is not the vulnerable copy. The advisories concern CSS stringification XSS and attacker-controlled source-map path disclosure during CSS processing; the latter is principally build/development tooling exposure, not direct access to chat data. npm's only automatic remediation offered Next.js `16.5.1`, a major version upgrade. No forced upgrade was made. A temporary scoped PostCSS override was tested but npm retained the invalid nested lock resolution, so it was removed; a validated Next 15-compatible override or separately tested Next major upgrade remains the safe remediation decision before release.
