# Phase 14 Notifications and Dashboard Integration

## Scope

Provide a recipient-only notification inbox, an unread badge, read controls, stable pagination and authorized links. Deliver events from existing connection, booking, application, pitch-deck, moderation and private-message workflows. Keep private message bodies, document contents and moderation reasons out of new notification payloads. Reuse existing role-scoped dashboard queries and link to their management routes.

## Security and delivery

Use additive database changes. Workflow triggers derive recipients from source rows and create notifications in the same transaction. Existing admin decisions remain the sole producer for moderation and verification. Deduplicate workflow events with a unique event key. Restrict notification reads to the recipient and expose narrow read-state RPCs that derive the caller from the authenticated session. Send private Realtime Broadcast invalidation signals using recipient-specific topics and authorization policies. Links are constructed from known application routes, and no payload supplies a URL.

## Validation and release boundary

Prepare rollback-only authorization tests and local unit checks. Review the migration and validate local lint, types, tests and build. Testing deployment requires separate approval. Browser acceptance against Testing after deployment must cover responsive widths, notification updates and account isolation. Founder and Investor browser coverage is deferred if their test accounts remain unavailable. Production remains unchanged.

## Implementation notes

The migration also removes free-text reasons from historical admin notification payloads. The original case and protected audit records retain decision reasons. The migration takes an exclusive lock on the notification table while replacing these payloads and restores the existing immutable-fields trigger in the same statement. Review lock duration against production volume before any production release.

Notification events use source IDs and transaction-scoped transition keys. Repeated no-op transitions produce no event. Message delivery uses the immutable message ID as its deduplication key. Private Broadcast sends an empty invalidation signal to the recipient's topic. Restrictive policies prevent cross-topic reads and client sends in this namespace. The inbox and badge coalesce refreshes and poll as a fallback. Notifications remain outside the Postgres Changes publication because DELETE events do not enforce RLS.

Existing role dashboard queries already use scoped records and exact counts. The workspace now links to messages and relevant management routes, and Talent has a private applications list. Testing deployment and the completed live checks are recorded in `docs/PROGRESS.md`.

## Static review and Testing gate

Read-only Testing metadata confirmed 30 migrations through `20261214221658`, the enabled notification immutability guard, recipient-only SELECT RLS and no notification Postgres Changes publication. The managed Realtime send and topic functions and required privileges are present. Testing has no Realtime message policies. Three legacy admin notification rows contain a reason field. The proposal removes that field while preserving case and audit records.

The migration fails closed on unexpected notification grants or policies. Restrictive policies protect the notification topic namespace even if another permissive policy exists. A statement-level update signal coalesces mark-all changes per recipient. Eight Phase 10 assertions now expect sanitized notification payloads while retaining their audit reason assertions.

The local PostgreSQL simulation models Supabase authorization and Broadcast functions. Testing subsequently passed the live private-channel isolation, connection delivery, read-state and regression checks. Founder and Investor browser coverage and full live booking, application and pitch-deck browser workflows remain deferred. Review notification-table lock duration before production release. Polling provides a refresh fallback if Broadcast is unavailable.
