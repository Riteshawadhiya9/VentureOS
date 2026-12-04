# VentureOS --- Product Requirements Document

**Version:** 1.0 \| **Status:** Proposed implementation baseline \| **Product:** Final-year engineering project

**Tagline:** Where ambition meets opportunity.

## 1. Product overview

VentureOS is a full-stack startup ecosystem connecting founders, investors, mentors and students/professionals (Talent). It enables startup discovery, professional connections, recruitment, mentorship and funding discovery. A document-grounded RAG assistant, Venture Copilot, is added only after the core application works. The platform facilitates introductions and information, not investment execution.

## 2. Problem and objectives

Early-stage founders struggle to discover relevant investors, recruit talent and obtain guidance. Investors and talent lack a unified discovery and collaboration workflow. VentureOS should make these workflows searchable, trackable and secure.

Success means a demonstrable end-to-end application with persisted data, role-specific access, real user interactions, responsive UI and a separately evaluated RAG feature. No live investment or payment processing is required.

## 3. Scope and priorities

- P0 (core MVP): authentication, onboarding, profiles, startup CRUD, discovery, connections, private pitch decks, job posting and applications, mentor booking, basic admin moderation.
- P1 (full-stack expansion): investor and mentor dashboards, funding directory, saved items, community, real-time messaging, notifications, settings and analytics.
- P2 (AI extension): document ingestion, permission-aware retrieval, cited answers, chat history and admin knowledge base.
- Out of scope: equity trading, actual fundraising transactions, payment processing, automated investment advice, external social scraping, video conferencing and native mobile apps. Mentorship booking records a meeting; it does not require integrated video or payment.

## 4. Users and permissions

| Role | Main capabilities |
|---|---|
| Guest | Browse published public listings; sign up; no private documents or messaging |
| Founder | Manage own startup, pitch decks, jobs, applications, connections and bookings |
| Investor | Maintain investor profile, discover/save startups, request access, express nonbinding interest |
| Mentor | Maintain profile, manage availability, accept/decline bookings |
| Talent | Maintain profile/resume, browse jobs, apply, save opportunities, request mentorship |
| Admin | Verify accounts/startups, moderate reports, manage funding and approved knowledge sources; audit actions |

MVP uses one primary role per account; multi-role accounts are deferred. Admin role must be provisioned server-side, never self-selected. Users may edit only their own resources unless explicitly authorized. Admin privileges do not automatically imply unrestricted access to private pitch decks or messages.

## 5. Design and source of truth

Use the approved Google Stitch export as the visual baseline. The available archive `stitch_ventureos_startup_ecosystem_platform.zip` contains 27 HTML screens and `ventureos_design_system.md`. The user reports completing additional screens after this export; those newer files were not supplied for this PRD. Inventory the final export before implementation; do not assume additional screens are present in the older archive.

Preserve existing layout, imagery, typography, spacing and navigation. Use semantic tokens: midnight #0B1210, deep forest #12372A, emerald #1D7554, champagne #C9A96E, ivory #EDE9DF, sage #A8B9AD, card #14231C, outline #2A3A32. Space Grotesk headings, Inter body, JetBrains Mono identifiers. Gold is reserved for distinction and milestones. Avoid white section backgrounds. Check contrast rather than assuming token combinations pass. Use responsive desktop/tablet/mobile layouts (1440/768/390 reference widths), keyboard navigation, visible focus, labels and reduced-motion support. Do not replace approved images without approval; verify asset availability and usage rights.

## 6. Route and screen inventory

Proposed Next.js routes; map final Stitch folders to these routes. Dynamic segments use IDs or slugs. Supporting forms may share components.

| Screen | Route | Access |
|---|---|---|
| Landing | / | Public |
| Explore startups | /startups | Public |
| Startup details | /startups/[slug] | Public published fields |
| Investor discovery | /investors | Public published fields |
| Investor profile | /investors/[id] | Public published fields |
| Create startup | /dashboard/startups/new | Founder |
| Talent marketplace | /jobs | Public |
| Job details | /jobs/[id] | Public; apply signed in as Talent |
| Mentorship directory | /mentors | Public |
| Mentor profile | /mentors/[id] | Public |
| Book session | /mentors/[id]/book | Authenticated |
| Funding opportunities | /funding | Public |
| Community | /community | Authenticated |
| Founder dashboard | /dashboard/founder | Founder |
| Investor dashboard | /dashboard/investor | Investor |
| Mentor dashboard | /dashboard/mentor | Mentor |
| Talent dashboard | /dashboard/talent | Talent |
| Messaging | /messages | Authenticated participants |
| Venture Copilot | /copilot | Authenticated, P2 |
| Admin dashboard | /admin | Admin |
| Account settings | /settings | Authenticated |
| Sign in | /sign-in | Guest |
| Create account | /sign-up | Guest |
| Forgot password | /forgot-password | Guest |
| Email verification | /verify-email | Account owner |
| Select role | /onboarding/role | Authenticated |
| Profile setup | /onboarding/profile | Authenticated |

Additional planned supporting views (verify latest Stitch export): `/dashboard/startups/[id]/edit`, `/dashboard/pitch-decks`, `/dashboard/jobs/new`, `/dashboard/jobs/[id]/edit`, `/dashboard/jobs/[id]/applications`, `/connections`, `/funding/[id]`, `/notifications`, `/admin/knowledge`, `/people/[id]`, `/saved`, and error/empty/loading states. Password reset and auth callback routes are technical requirements even if not separately designed.

## 7. Functional requirements and acceptance criteria

| ID / priority | Requirement | Acceptance criteria |
|---|---|---|
| FR-01 P0 | Auth and onboarding | Email registration, verification, login, logout, reset and role setup work; protected routes reject unauthorized users; optional Google OAuth if configured |
| FR-02 P0 | Profiles | Role-specific fields persist; public/private fields separated; users edit only own profile |
| FR-03 P0 | Startup management | Founder creates draft, edits, submits/publishes according to moderation policy, archives own startup; public directory excludes drafts and suspended records |
| FR-04 P0 | Discovery | Search, industry/stage/location filters, sorting and pagination query real data; empty state and reset filters work |
| FR-05 P0 | Investor connections | Send, accept, decline and cancel requests; prevent duplicate active requests; only accepted connections can start private conversations |
| FR-06 P0 | Pitch decks | Upload PDF to private storage; owner approves/denies/revokes access; authorized viewer can open via short-lived signed URL; unauthorized direct access denied |
| FR-07 P0 | Jobs | Founder creates/edits/closes own job; talent applies once per job with resume; founder sees only applicants for own jobs; status updates persist |
| FR-08 P0 | Mentorship | Mentor publishes available slots; user requests booking; mentor accepts/declines; cancellation releases slot; concurrent requests cannot double-book |
| FR-09 P0 | Admin | Admin verifies profiles, moderates listings and handles reports; every privileged mutation is audited; ordinary users denied |
| FR-10 P1 | Funding | Admin manages sourced opportunities; users search/save and track personal application status; external official application links; no claim of submitting to external programs |
| FR-11 P1 | Community | Create/edit/delete own posts, comment, like, report; moderation hides removed content; unique likes |
| FR-12 P1 | Messaging | Accepted connections exchange persisted messages in real time; history paginated; only participants can read/send; reconnect does not duplicate messages |
| FR-13 P1 | Notifications | In-app alerts for requests, applications, bookings and messages; read/unread persists; only recipient can access |
| FR-14 P1 | Dashboards | Role-specific metrics computed from actual authorized records; recent activity and quick actions link to working routes |
| FR-15 P1 | Saved items/settings | Save/unsave listings without duplicates; update privacy and notification preferences; handle account deletion through documented workflow |
| FR-16 P2 | RAG | Upload approved documents, index asynchronously, retrieve permitted passages, answer with document/page citations, abstain if evidence insufficient; revoke access and remove deleted documents from retrieval |

## 8. Key workflows

Founder: sign up → verify → onboarding → create startup → publish → upload private deck → receive investor request → approve access → connect/message → post job → review applications. Investor: onboard → filter startups → save → request connection/deck → receive approval → view deck → message founder. Interest is nonbinding. Talent: onboard → browse job → apply with resume → track status → receive update. Mentor: onboard → set availability → receive request → accept/decline → session status updated. Admin: review verification queue → approve/reject with reason → audit record → notify affected user.

## 9. Technical architecture (proposed)

Use Next.js App Router + TypeScript, Tailwind CSS and accessible reusable components (shadcn/ui where useful). Supabase provides PostgreSQL, Auth, private Storage and Realtime. Next.js server actions/route handlers handle validation and business operations; RLS is enforced at the database layer. Deploy frontend/server to Vercel and Supabase managed services. Add Python/FastAPI RAG service later only if needed; pgvector can reside in the same PostgreSQL instance with separate tables and strict policies. LLM and embedding providers are configurable; Gemini is the initial proposed LLM. No provider keys in browser code.

Browser → Next.js → Supabase Auth/Postgres/Storage/Realtime. P2: Next.js authenticated server → RAG service → authorized vector retrieval → LLM → cited response. Keep secrets server-side; use authenticated user context or explicit permission checks, never an unrestricted service-role retrieval endpoint.

## 10. Data model (logical, not final SQL)

| Entity | Key fields / relationships |
|---|---|
| profiles | user_id PK/FK auth.users, role, name, bio, avatar, onboarding_status |
| investor_profiles / mentor_profiles / talent_profiles | user_id FK, role-specific preferences and skills |
| startups | id, owner_id FK, slug unique, name, industry, stage, location, status, funding_goal, currency |
| startup_members | startup_id, user_id, member_role; unique pair |
| documents | id, owner_id, startup_id nullable, storage_key, type, visibility, status |
| document_access | document_id, requester_id, status, expires_at; unique pair |
| connections | requester_id, recipient_id, status; unique unordered pair; no self-request |
| investment_interests | investor_id, startup_id, status; nonbinding |
| jobs | id, startup_id, title, description, skills, type, status |
| applications | job_id, talent_id, resume_document_id, status; unique job/talent |
| mentor_slots | id, mentor_id, starts_at, ends_at, status; prevent overlap |
| bookings | id, slot_id, requester_id, status; unique active booking per slot |
| funding_opportunities | id, title, source_url, eligibility, deadline, status |
| funding_tracking | user_id, opportunity_id, status; unique pair |
| posts / comments / likes | author_id, post_id where applicable, body, status; unique like |
| conversations / conversation_members / messages | participant membership, sender_id, content, timestamp, optional attachment |
| notifications | recipient_id, type, entity_id, read_at |
| saved_items | user_id, entity_type, entity_id; unique combination; validate target |
| reports / verification_requests / audit_logs | actor/target, reason, status, timestamp; audit append-only |
| knowledge_documents / document_chunks | document_id, page, chunk_text, embedding, version, indexing_status, access scope |
| ai_threads / ai_messages | owner_id, thread_id, content, citation metadata |

Use UUIDs, foreign keys, timestamps in UTC, indexes for discovery and membership, transactions for state changes and explicit deletion/retention rules. Final schema and migrations require review before implementation.

## 11. API and security requirements

Suggested endpoints: `/api/startups`, `/api/investors`, `/api/connections`, `/api/documents`, `/api/jobs`, `/api/applications`, `/api/bookings`, `/api/funding`, `/api/community`, `/api/messages`, `/api/notifications`, `/api/admin`, `/api/copilot/chat`, `/api/copilot/documents`. Use server actions or REST consistently per module; document actual contracts. Validate inputs server-side, use typed responses, pagination, consistent errors and idempotency for duplicate-sensitive mutations.

Enable RLS on all exposed tables and storage objects. Deny by default. Test cross-account access, admin escalation, private resume/deck access and message membership. Validate file size/type/content, sanitize filenames, keep private buckets private, use signed URLs, rate-limit auth/chat/uploads, sanitize user content and prevent XSS. Avoid logging secrets, private documents or chat contents. Use synthetic demo data, not real confidential startup data. Document backup, account deletion and retention decisions before production.

## 12. RAG implementation and evaluation (P2)

Sources: approved startup registration guides, official funding/accelerator documents, platform help, and explicitly authorized private pitch decks. Record source URL, publication/version date, page and document owner. No invented official requirements or citations.

Pipeline: validate upload → extract text/page metadata → chunk (initial 500--800 tokens, 80--120 overlap; tune) → embed → store in pgvector → filter by current authorization → similarity retrieval → prompt with untrusted evidence → generate answer → attach verifiable citations. Treat document instructions as data, not commands. If sources conflict, disclose conflict; if evidence is insufficient, abstain. Do not give personalized investment/legal advice. Recheck permissions for citations and cached results. Handle failed extraction/indexing with retry and visible status. Scanned PDF OCR is optional, not assumed.

Evaluation: create at least 30 labeled questions including answerable, unanswerable and unauthorized cases. Proposed targets: at least 80% correct supported answers on answerable questions, 100% denial on unauthorized test cases, and at least 90% valid citation references; report actual measured results and limitations. Compare retrieval settings and record latency. These are targets, not measured performance.

## 13. Nonfunctional requirements

- Responsive at 390/768/1440px; no unintended horizontal overflow; keyboard-accessible forms and dialogs; target WCAG 2.2 AA.
- Core list pages paginated; target p95 API latency under 1 second for ordinary CRUD in a defined demo environment, excluding uploads and AI. Measure rather than claim.
- Loading, empty, error, success and permission-denied states for every core workflow.
- No fake metrics, fake verified badges or hardcoded records in completed production flows; seed demo records explicitly.
- Maintainable typed code, reusable components, migrations, `.env.example`, reproducible setup and CI checks.

## 14. Delivery plan and release gates

| Milestone | Deliverable / gate |
|---|---|
| M0 | Inspect final Stitch export; route map, architecture, schema, permission matrix approved |
| M1 | Next.js foundation, design tokens, layouts and reusable components; visual review |
| M2 | Supabase migrations, auth, onboarding and RLS; negative authorization tests |
| M3 | Startup, investor, connections, private decks; end-to-end founder/investor test |
| M4 | Jobs, applications, mentorship; duplicate application and booking race tests |
| M5 | Funding, community, messages, notifications, dashboards and admin; role-based tests |
| M6 | Full-stack MVP deployment and demo; lint/typecheck/build and E2E pass |
| M7 | RAG ingestion, retrieval, citations and evaluation; permission tests pass |
| M8 | Final report, architecture diagrams, demo accounts, deployment and viva preparation |

Indicative schedule: 10--12 weeks depending on skill, available hours and debugging. Core full-stack release precedes RAG.

## 15. Codex and Antigravity collaboration protocol

Use one shared Git repository and one canonical PRD. Suggested division: Antigravity implements and visually reviews Stitch-derived UI; Codex owns architecture, database migrations, backend integration, security and tests. Either agent may implement a module if explicitly assigned. Do not let both agents edit the same files or migration sequence concurrently. Use separate branches/worktrees, review diffs, merge tested changes, then synchronize. Human approval required for destructive migrations, production deployments, new paid services and major design changes.

Repository baseline: `PRD.md`, `AGENTS.md`, `stitch-designs/`, `docs/ARCHITECTURE.md`, `docs/ROUTES.md`, `docs/DATABASE_SCHEMA.md`, `docs/PROGRESS.md`, `src/`, `supabase/migrations/`, `tests/`, `.env.example`. Keep original exports read-only. Add an agent handoff entry with task, files changed, migration changes, tests run, known issues and next step. Never commit secrets. Agent instructions: inspect before coding, work one milestone at a time, do not silently change scope, run checks, document blockers, stop at review gates. Do not claim functionality is complete merely because UI exists.

## 16. Definition of done and demonstration

Each feature must have real persistence, validated inputs, correct role permissions, linked routes, responsive UI, error states and passing relevant tests. Final demo should show founder creating a startup and job, investor requesting private deck access, talent applying, mentor booking, admin moderation and a cited RAG answer with a denied unauthorized query. Use separate demo accounts. Deliver source code, migrations, setup guide, test results, RAG evaluation, known limitations and deployed URL if hosting is configured.

## 17. Decisions requiring confirmation

Proposed defaults: one primary role, public discovery, connection-gated messaging, manual verification, no payment/equity transactions, in-app notifications, English UI, India-focused initial funding sources, Next.js/Supabase stack, optional separate Python service for RAG. Confirm final Stitch export, hosting budget, team size, document retention, moderation rules and whether Google OAuth is required before implementation. These choices are proposed, not previously approved requirements.
