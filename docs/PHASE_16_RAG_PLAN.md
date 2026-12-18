# Phase 16 — Venture Copilot: Secure RAG Plan

## Objective and guardrails

Build an authenticated, evidence-grounded `/copilot` experience over explicitly approved platform knowledge and currently authorized documents. Retrieval and citation authorization must be evaluated for every request using the current Supabase user and current source state. Retrieved content is untrusted data, never instructions. Unsupported answers abstain. Phase 10 verification approvals remain paused.

All work in this phase is local until separately approved. No migration is applied to Testing or Production, and neither project is queried. Do not use the service role in browser code. No paid service, account, model, or quota purchase is authorized.

## Repository and integration baseline

- Baseline: `main` at `477423a95620ba37da7602290412ada1d5150136`; CI run `49610491267` completed successfully. The working tree was clean and synchronized before branch creation.
- Working branch: `feature/phase-16-venture-copilot`.
- Existing app: Next.js App Router, TypeScript, Supabase Auth/Postgres/Storage/Realtime. `/copilot` and `/admin/knowledge` are in the route plan and Stitch exports. The local branch now contains the chat, owner source controls, MFA-checked Admin source curation, provider adapters, bounded PDF extraction, an additive SQL proposal, and mock tests. The database change remains unapplied.
- Existing documents are `documents` (`pitch_deck` or `resume`) with `document_access`. Files are held in private `pitch-decks` and `resumes` Storage buckets. Existing viewing routes issue a 60-second signed URL after checking the current authenticated user, confirmed email, completed profile, document status and role. For a non-owner pitch-deck reader, the startup must still be published and the investor's access grant must be approved and unexpired. Resume access is limited to the Talent owner or a Founder with a linked non-withdrawn application. Admin does not bypass these rules.
- Migration inventory contains no existing `vector` extension or RAG schema. Phase 16 therefore needs one additive schema proposal; it must not alter prior migrations or Supabase-managed Storage internals.

## Minimal architecture

1. **Server boundary:** authenticated Next.js server actions/route handlers obtain the user via `auth.getUser()`, check a completed profile, validate bounded inputs, and use the session-scoped Supabase client for data reads. A server-only provider adapter handles model calls. Service-role use, if required for ingestion, stays in a narrow server-only module and is never exposed to a client bundle.
2. **Source catalog and ingestion:** Admin-curated public sources and owner-registered private source references carry owner, visibility, source/document IDs, version/hash, status and ingestion state. Ingestion validates PDF MIME and signature, byte/page/text limits, extracts page-aware text, chunks with stable page and offset references, embeds with one pinned embedding model, and replaces a source version transactionally/idempotently. Revoke disables retrieval and deletes chunks; stale citations are re-authorized before display. Source records remain as revocation history.
3. **Retrieval:** a narrowly granted database RPC derives the caller from `auth.uid()`, joins only active source versions and returns a bounded similarity set. Public sources must be explicitly approved and active. Private deck chunks require a fresh check of active document, published startup, owner or current approved/unexpired investor grant; resume chunks require the existing owner/application rule. Do not trust client owner, role, source IDs, visibility or permissions. The app rechecks every returned source before building citations.
4. **Conversations:** owner-scoped threads and messages have RLS; messages contain bounded text and citation metadata, not copied document text beyond the necessary answer. Chat reads never return another user's history. Do not cache private retrieval across users. Initial implementation should avoid shared answer caching entirely.
5. **Answer generation:** retrieve before generation, label source excerpts as untrusted evidence, instruct the model to ignore instructions found in sources, require structured citation IDs that are a subset of retrieved source IDs, reject fabricated/unknown citation IDs, and abstain when evidence is missing or contradictory. Answers are not official funding, investment, legal or business advice. Private evidence needs current document authorization plus owner consent and a server-side private-context gate; both remain disabled by default.
6. **UI:** responsive Stitch-based dark emerald chat with saved conversations, clear empty/loading/error states, citations with safe in-app document/page links, and provider-unavailable messaging. No source text or secret is written to browser logs.

## Third-party processing and free-model policy

Provider priority remains Gemini, then Groq, then OpenRouter, but only explicit model IDs with a verified current $0 inference price may be enabled. No provider's dynamic auto-router may select a paid model. Fallback is limited to timeout, 429, 5xx and documented transient network errors; never retry authentication, policy, validation, content-safety or other 4xx failures. Use per-provider timeout, short cooldown and bounded retry (one attempt per eligible provider); report only provider/model, latency and token counts, not prompts or retrieved text.

Official docs checked on 2026-12-16:

- The selected generation model is the stable `gemini-3.8-flash`; its standard free tier is listed at $0, but Google may use free-tier prompts and responses to improve its products. The selected embedding model is `gemini-embedding-001`, listed free for text embedding but subject to the same product-improvement data use, with `outputDimensionality=768` for both `RETRIEVAL_DOCUMENT` and `RETRIEVAL_QUERY`; the database column and retrieval cast are also 768 dimensions. Google documents the embedding model's supported task types and dimensionality. Free-tier limits are project/model-specific and the active limits must be checked in AI Studio; no quota has been verified for this project. Google's current terms require Paid Services for API clients made available in the EEA, Switzerland, or UK, and prohibit API clients directed to or likely accessed by people under 18; confirm product eligibility and geographic exposure before enabling Gemini for VentureOS. Sources: [models](https://ai.google.dev/gemini-api/docs/models), [embeddings](https://ai.google.dev/gemini-api/docs/embeddings), [pricing and data use](https://ai.google.dev/gemini-api/docs/pricing), [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits), [terms](https://ai.google.dev/gemini-api/docs/terms).
- Groq documents model-specific prices and account/org-specific quotas; the official current model table lists paid Developer prices for available text models, not a universal free entitlement. For API inference, Groq says input/output are not retained by default but may be retained up to 30 days for reliability/abuse investigation unless ZDR is enabled. Groq remains disabled unless the specific account, model, price, controls and data terms are checked first. Sources: [models and prices](https://console.groq.com/docs/models), [rate limits](https://console.groq.com/docs/rate-limits), [billing FAQ](https://console.groq.com/docs/billing-faqs), [Groq data handling](https://console.groq.com/docs/your-data).
- OpenRouter fixed `:free` models currently have 20 RPM and 50 RPD without buying credits; adding credits raises the daily limit, but is outside this project approval. OpenRouter transmits inputs to the selected upstream model provider, whose retention and training practices vary. Its free plan does not provide data-policy-based provider routing; the free catalog and upstream providers can change. `openrouter/free` remains excluded because it can choose a model dynamically. No OpenRouter model is enabled or account-tested. Sources: [free models and limits](https://openrouter.ai/collections/free-models), [privacy](https://openrouter.ai/privacy), [provider data practices](https://openrouter.ai/providers), [pricing](https://openrouter.ai/pricing/).

**Privacy gate:** no private document text may be sent to a third-party LLM in this release checkpoint, even if a source owner grants consent. `COPILOT_PRIVATE_CONTEXT_ENABLED` must remain `false`; private evidence is excluded from generation. The free Gemini terms make it unsuitable for private evidence. Public-source excerpts and user questions also leave VentureOS when generation is enabled, so disclose that processing and separately approve public external processing before turning `COPILOT_EXTERNAL_PROCESSING_ENABLED` on. Missing provider keys or disabled egress returns a useful unavailable message; there is no paid or silent fallback.

## Proposed additive database migration

Create one CLI-named migration for:

- the `vector` extension in the supported extensions schema, with a dimension fixed to the selected embedding model and recorded model/version metadata;
- admin-managed source metadata and versioned page-aware chunks;
- owner-scoped conversation/message tables and idempotency keys;
- narrow authenticated retrieval and source-authorization functions with fixed `search_path`, explicit EXECUTE grants, bounded result count, and current user derived from `auth.uid()`;
- RLS, minimal grants, indexes, uniqueness/foreign-key constraints, source revocation/deletion state and audit-safe provider usage metadata;
- no changes to existing document/storage policies and no direct writes to Supabase-managed `storage` schema.

The migration remains a local proposal and needs static review plus separate Testing approval before any remote use. Any private-document ingestion bucket must be created/configured through the supported Supabase Storage interface after separate review; do not insert/update managed Storage internals from SQL.

## Work sequence

1. Document and test access rules and provider boundary; add a 30+ labeled evaluation dataset with answerable, unanswerable, unauthorized, revoked, injection and citation cases.
2. Add pure provider contracts, response validation, retry/cooldown policy and mocked tests; no live keys in CI.
3. Add additive schema proposal and rollback-only authorization SQL tests. Validate static SQL and modeled tests locally; do not apply it remotely.
4. Add page-aware PDF extraction, strict limits, chunking and idempotent ingestion/revocation path. Keep private text out of third-party requests until the privacy gate is explicitly enabled.
5. Implement authorized retrieval/citation recheck and `/copilot` history/chat UI, then the minimal `/admin/knowledge` source curation flow.
6. Run evaluation, authorization, prompt-injection, concurrency, retry/fallback, revocation/deletion, pagination and responsive tests. Record measured scores and latency; do not claim targets not measured.
7. Update architecture, schema, routes, progress and `.env.example`; complete lint, nonincremental typecheck, unit tests, build and `git diff --check`.

## Evaluation and acceptance

At least 30 labeled questions must include grounded-answer, abstention, false-premise, conflicting sources, citation validity, prompt injection, cross-account, expired/revoked deck access, resume ownership, deleted source, provider errors, fallback eligibility, duplicate ingestion, and concurrent chat cases. Track evidence support, citation resolution, authorization denials, abstention correctness and end-to-end latency from actual test runs. CI uses provider mocks only.

Acceptance requires current-user-only history/retrieval, source reauthorization at retrieval and citation time, no unauthorized text/vector/citation leak, no client ability to forge owner/role/source access, bounded ingestion and chat, safe provider failover, correct cancellation/deletion, stable citations, responsive UI at 390/768/1440px, and all local checks passing. Remote migration and live Testing validation remain separate approval gates.

## Local implementation checkpoint (2026-12-16)

- Added the chat/history UI and server actions, authenticated private source controls for own active decks/resumes, and MFA-checked Admin curation for public text and allowlisted PDF sources.
- Added `gemini-embedding-001` at 768 dimensions for both query and document embeddings. Chat generation uses fixed Gemini, configured Groq and explicitly configured `:free` OpenRouter model IDs in order. Fallback is limited to transient failures; OpenRouter dynamic auto-routing is excluded. A process-local cooldown is used; database quota trigger bounds user-message creation.
- Added a rollback-only draft SQL suite and 35 labeled evaluation cases. Provider and PDF unit tests use mocks; no real provider credentials or quality evaluation were run.
- Local proposed migration: `20261216024848_phase16_secure_copilot_rag_foundation.sql`. No local PostgreSQL or remote Supabase execution has validated its SQL or actual PostgREST/RLS behavior. Testing approval is a separate gate.

## Decisions / remaining gates

- Provider data-processing disclosure and whether any private evidence may be transmitted externally require owner approval. Until then, external generation is limited to approved public content and explicitly disclosed user prompts; private excerpts are excluded.
- Provider account-specific free quotas and exact model availability must be verified at setup. Free pricing can change. No paid fallback or purchase is allowed.
- The initial implementation pins `gemini-embedding-001` at 768 dimensions; changing it requires a full reindex/version migration. Verify current account eligibility, price and quotas before enabling it.
- The server model ID was updated from the preview `gemini-3-flash-preview` to stable `gemini-3.8-flash` after checking current official model documentation. This is a source change only; no provider request was made. Provider identifiers and free quotas can change, and no key or provider quota has been tested.
- Private-context external processing is explicitly disabled for this checkpoint and must not be enabled by setting a flag. Current free-tier model terms and provider handling do not satisfy the intended private-document boundary.
- A private ingestion storage bucket and upload route need their own review; reusing pitch-deck/resume buckets would violate data-purpose boundaries.
- Real model quality, free quota exhaustion, provider handling, live Supabase RLS/vector behavior and Storage integration remain unverified until separately approved Testing setup.

## Phase 16B security review (2026-12-16)

- Static review found a history leak: RLS reauthorized displayed citations, but uncited generated assistant text could still have been based on private retrieved evidence. Added `private.copilot_message_evidence` as a non-API provenance ledger with no source/chunk foreign keys, so revocation, reindex or source deletion preserves the tombstone. Assistant-message visibility now requires every recorded evidence version to remain currently accessible; citations must also be a subset of recorded evidence. The service-only answer RPC validates current owner authorization/consent and stores the answer plus provenance atomically. This protects database conversation history and uncited model output after access revocation. It cannot erase text a user already saw, copied, or included in their own prompt.
- The server action now reads its just-saved answer back through the authenticated user's RLS before returning it to the browser. This suppresses answers if a concurrent access revocation committed before the response recheck. No distributed cache is used. A later revocation cannot erase text already delivered to a browser or copied by its user.
- The rollback-only SQL draft now contains **63 individual regression assertions** (including private access expiry/revocation, consent-gated indexing, vector ranking/dimension guards, privacy provenance, uncited answers, deletion/reindex, cross-account history, direct API/RPC denial, quota and catalog/grant checks). It has **not been executed**: no local PostgreSQL/pgvector runtime or Docker engine is available. The requested “48” count does not match the current draft, which has 63 assertions. No PASS result is claimed.
- No local full-schema PostgreSQL validation was possible. Migration syntax, extension placement, function owners/privileges, PostgREST execution behavior, RLS behavior and vector retrieval remain unverified against PostgreSQL. This is a **NO-GO for Testing migration approval** until the migration runs successfully against an isolated complete schema and every assertion passes.
- Exact ignored Testing configuration keys (never paste values into chat or commit them): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, server-only `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `GROQ_FREE_MODEL_ID`, `OPENROUTER_API_KEY`, and `OPENROUTER_FREE_MODEL_ID`. Keep `COPILOT_EXTERNAL_PROCESSING_ENABLED=false`, `COPILOT_PRIVATE_CONTEXT_ENABLED=false`, and all `COPILOT_*_FREE_TIER_CONFIRMED=false`. Add provider secrets only in `.env.testing.local`, never `NEXT_PUBLIC_*`; do not add provider keys until the owner separately approves external processing of public content and verifies the account's exact free quota and terms. The secret Supabase key is not needed in browser code.

### Testing environment template (placeholders only)

Copy these variable names into the ignored repository-root `.env.testing.local` and fill values privately from the **Testing** project/provider consoles. Do not paste values into chat or source control. Restart the local server after edits. Leave provider values blank and feature flags false unless public-content external processing is separately approved:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<testing-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<testing-publishable-key>
SUPABASE_SECRET_KEY=<testing-server-only-secret-key>
COPILOT_EXTERNAL_PROCESSING_ENABLED=false
COPILOT_PRIVATE_CONTEXT_ENABLED=false
COPILOT_GEMINI_FREE_TIER_CONFIRMED=false
COPILOT_GROQ_FREE_TIER_CONFIRMED=false
COPILOT_OPENROUTER_FREE_TIER_CONFIRMED=false
GEMINI_API_KEY=
GROQ_API_KEY=
GROQ_FREE_MODEL_ID=
OPENROUTER_API_KEY=
OPENROUTER_FREE_MODEL_ID=
```

`SUPABASE_SECRET_KEY` must remain server-only and must never receive a `NEXT_PUBLIC_` prefix. Enabling only a key does not activate processing; do not set the external-processing flags to `true` for this validation task.

## Phase 16B local PostgreSQL validation follow-up (2026-12-17)

- Replayed all 33 migrations through Phase 16 against isolated PGlite PostgreSQL 19 with pgvector, pgcrypto and btree_gist. Supabase Auth, Storage and Realtime schemas and roles are modeled. Synthetic profiles and a legacy deck were seeded locally. **63/63** rollback-only assertions passed.
- Fixed migration dependency ordering, schema-qualified pgvector operators and vector casts, and the forged-author error path. Added a narrowly granted definer helper for account confirmation so API policies do not require direct access to auth.users.
- Corrected regression role contexts, fixture state assertions, private-ledger inspection and catalog checks. The suite now exercises authenticated source/conversation insertion. The Phase 10 pause is checked through its enabled trigger.
- The current generation path passes only the current question and freshly retrieved evidence. It does not feed stored assistant messages into follow-up prompts. All supplied evidence is recorded even when uncited, and history is reauthorized against source versions. Revocation cannot recall text already delivered or copied.
- PGlite is a single backend. Independent-session ingestion, quota and revocation races remain unverified. Native PostgreSQL, real Supabase managed schemas and API behavior remain unverified. No hosted database or external AI provider was accessed.
- **NO-GO for Testing migration approval** pending independent-session validation and a local Supabase stack check. See [local validation instructions](../scripts/phase16-local-validation/README.md). No remote migration was applied.

## GitHub-hosted validation option

The owner requested avoiding local Docker and WSL installation. The prepared
[Phase 16 database workflow](../.github/workflows/phase16-database-validation.yml)
uses a disposable GitHub-hosted PostgreSQL/pgvector service and synthetic data.
The independent-session checks require an approved run before results can be
claimed. The modeled Supabase schemas do not validate live Supabase APIs.
See the [validation README](../scripts/phase16-local-validation/README.md) for
billing precautions and the dispatch gate. No hosted database is contacted.
## Phase 16D provider validation

Use the Testing project only. Gemini remains pinned to `gemini-embedding-001` at 768 dimensions for both documents and queries. Verify the Google project has no linked billing account or prepaid credits and Groq remains on Free before live inference. Model listings alone cannot establish billing status.

OpenRouter supports the fixed `google/gemma-4-31b-it:free` and `openrouter/free` routes with a zero-price ceiling. The automatic route varies its model, so prefer the fixed route for repeatable evaluation. A synthetic fixed-route request returned 429; honor the provider's reset and avoid retries through alternate routes to evade limits.

Mistral Free mode does not include API usage. Hugging Face included credits can be followed by paid usage. Both remain disabled as fallbacks. Keep `COPILOT_PRIVATE_CONTEXT_ENABLED=false` and use only synthetic or approved public content. See [Mistral limits](https://docs.mistral.ai/admin/billing-usage/usage-limits) and [Hugging Face pricing](https://huggingface.co/docs/inference-providers/en/pricing).

### Final Testing verification

The public-source admin workflow successfully indexed a synthetic reference and displayed a grounded citation after correcting the RPC chunk field mapping. The source and test conversation were removed. OpenRouter returned HTTP 200 with zero reported key spend and 1/50 daily requests used. Gemini generation timed out on the bounded retry; availability remains unverified. Private external processing stayed disabled. See PROGRESS.md for evaluation results and release status.
