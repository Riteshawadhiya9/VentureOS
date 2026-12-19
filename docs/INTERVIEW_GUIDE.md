# VentureOS interview guide

## 30-second introduction

VentureOS is a role-based startup ecosystem application. Founders publish
startups and manage hiring, investors discover opportunities and request private
decks, mentors manage availability, and talent applies to jobs. Next.js handles
the interface and server actions, while Supabase provides authentication,
PostgreSQL, Storage and Realtime. The project emphasizes database-enforced
permissions and auditable state changes.

## Two-minute explanation

Startup discovery, hiring and introductions often live in separate tools.
VentureOS connects those workflows through one account and a role-specific
dashboard. Public directories show published records. Private decks, resumes,
messages and notifications have separate access rules.

The browser uses the Next.js App Router. Server actions validate input and
recheck the current user; PostgreSQL RLS, constraints and narrow RPCs enforce
ownership even when someone calls the API directly. For example, application
uniqueness prevents duplicate submissions, and booking transactions serialize
competing requests. Private documents use short-lived signed URLs.

Copilot retrieves authorized chunks from pgvector using 768-dimensional Gemini
embeddings, then checks citations against the retrieved evidence. Optional
generation can fall back from Gemini to Groq and OpenRouter under explicit
free-tier gates. External processing is off by default and private external
processing remains disabled. The system can fail safely when a provider is
unavailable.

Razorpay is a Testing-only, one-time checkout integration. Server-side pricing,
signature checks, durable webhook jobs and captured-payment verification protect
fulfillment. Genuine webhook delivery remains unverified. A separate
Testing-only free demo booking path was validated and is disabled by default.
Production is not deployed or approved.

## Technical architecture

Next.js server components render role-aware pages. Server actions and route
handlers check authentication and inputs. Supabase Auth issues sessions;
PostgreSQL RLS and fixed-search-path functions guard data; Storage holds
private documents and public avatars. Realtime delivers authorized messages
and notification invalidations. See [architecture](ARCHITECTURE.md).

## Database, authentication and security

One primary role belongs to each profile. Foreign keys, unique indexes,
transition guards and transaction locks protect relationships and state.
Supabase Auth supports email/password and Google OAuth. The callback validates
local redirects. Admins are provisioned by a trusted operator and require a
bound, verified TOTP factor and a live AAL2 session. Admin status grants no
general access to private messages or documents.

The database checks ownership on direct API access. A signed document URL
can remain usable until its 60-second expiry even after access is revoked.
Verification approvals stay paused until a private evidence-review workflow
is approved and implemented.

## Retrieval and payments

Copilot indexes approved sources into versioned chunks. Retrieval checks current
access before ranking; saved answers retain provenance and are hidden when
their evidence is no longer authorized. Retrieved text is untrusted input.
The generator receives bounded evidence, and citation IDs must match it.
Private sources require consent and are excluded from external processing in
the approved configuration.

Razorpay order prices are determined on the server. Checkout signatures and
raw-body webhook signatures are verified, valid events are durably queued,
and a supervised worker retries processing. Fulfillment rechecks order,
amount, currency and captured status. Duplicate events cannot create a second
booking. Payments remain disabled and genuine provider delivery is unverified.

## Challenges and solutions

- **Race conditions:** use a shared transaction lock and unique active-slot
  index for booking requests; test with separate PostgreSQL sessions.
- **Private access:** recheck current deck grants and source versions instead
  of relying on a hidden button or a previously generated answer.
- **Provider failures:** bound timeouts, retry only appropriate failures and
  use explicitly allowed free models.
- **Operational limits:** separate Testing from Production, keep secrets out
  of Git and require backup, SMTP and human-review gates before release.

## 50 practice questions

1. **What problem does VentureOS solve?** It connects startup discovery,
   hiring, mentorship and introductions in one workspace.
2. **Who are the main users?** Founders, investors, mentors, talent and admins.
3. **Why use Next.js?** It provides routing, server rendering and server actions.
4. **Why TypeScript?** It checks data shapes and catches many mistakes early.
5. **What does Tailwind do?** It provides reusable utility classes for styling.
6. **What is Supabase?** A managed platform for Auth, PostgreSQL, Storage and Realtime.
7. **Why PostgreSQL?** Relationships, transactions and constraints fit these workflows.
8. **What is RLS?** Row-level security limits which rows a database role may access.
9. **Why check permissions twice?** Server checks improve errors and RLS protects direct API access.
10. **What is a policy?** A database rule that controls permitted row operations.
11. **What is a foreign key?** It ensures a reference points to an existing row.
12. **What prevents duplicate applications?** A unique job and talent relationship.
13. **What is a transaction?** A group of changes that commits or rolls back together.
14. **Why lock a slot?** Competing requests must not reserve it twice.
15. **How are roles assigned?** Members select non-admin roles during onboarding.
16. **Can a user select Admin?** No. A trusted operator provisions Admin access.
17. **What is MFA?** An additional authentication factor beyond the password.
18. **What is AAL2 here?** A session verified with the required second factor.
19. **Why bind an Admin factor?** It prevents arbitrary user-enrolled factors from granting Admin access.
20. **How does Google login work?** Supabase handles OAuth and the app exchanges the callback for a session.
21. **Why validate redirect paths?** To prevent redirects to untrusted sites.
22. **How are private decks shared?** An investor requests access and the owner decides.
23. **What happens after revocation?** New signed URLs are denied; an existing URL can last until expiry.
24. **Who can read a resume?** Its owner and an authorized founder with a linked application.
25. **Who can read messages?** Participants with the required connection permission.
26. **Can admins read all messages?** No. Admin status does not grant private conversation access.
27. **How do notifications stay private?** Recipient-scoped RLS and guarded read operations.
28. **How are duplicate notifications avoided?** Workflow event keys and uniqueness prevent repeated delivery.
29. **What is Realtime?** A service that sends authorized updates without manual refresh.
30. **What is RAG?** Retrieval-augmented generation uses retrieved evidence to answer questions.
31. **What is an embedding?** A numeric representation used for similarity search.
32. **Why 768 dimensions?** The index and query use the same configured Gemini embedding size.
33. **What is pgvector?** A PostgreSQL extension for storing and searching vectors.
34. **What is a chunk?** A bounded piece of source text with location and version metadata.
35. **How are citations checked?** Returned IDs must belong to retrieved authorized evidence.
36. **What if a source is revoked?** Future retrieval and history access recheck its permissions.
37. **What is prompt injection?** Untrusted text tries to override the assistant's instructions.
38. **How is injection handled?** Treat source text as data and constrain output and citations.
39. **Which AI providers are supported?** Gemini, Groq and OpenRouter under explicit free-tier gates.
40. **When does fallback occur?** For appropriate transient failures, timeouts or rate limits.
41. **Is private data sent to AI providers?** External private processing is disabled in the approved setup.
42. **What happens if AI is unavailable?** The app returns a safe error instead of inventing an answer.
43. **How is the payment price protected?** The server sets the order amount.
44. **Why verify a webhook signature?** To reject forged provider events.
45. **What prevents duplicate fulfillment?** Durable event records and unique booking relationships.
46. **Is Razorpay live?** No. Only an explicitly enabled Testing mode exists.
47. **Was genuine webhook delivery verified?** No. It remains an open limitation.
48. **How were races tested?** Independent PostgreSQL sessions competed for the same slot.
49. **What does CI check?** Lint, nonincremental typecheck, Node tests and a production build.
50. **Is the project production-ready?** No. Human review, operational setup and explicit release approval remain pending.
