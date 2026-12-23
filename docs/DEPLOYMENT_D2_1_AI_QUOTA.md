# Deployment D2.1 — AI quota and zero-cost controls

## Status and boundary

Local implementation only. The proposed migration is
`20261220051204_deployment_d2_1_ai_quota.sql`, after the D2 privacy migration
`20261220024506_deployment_d2_profile_privacy.sql`. Neither has been applied
to a hosted project as part of D2/D2.1. Obtain separate approval and validate
the ordered migration history, dry run and rollback-only tests before any
Testing application. Production remains outside this work.

External processing and billing confirmation default to false. No provider
requests are made without both gates, the provider's free-tier confirmation,
its server-only key and a durable reservation. Private evidence is excluded.
These application gates cannot establish an account's billing status or
prevent an operator from enabling billing at a provider. Keep billing
unlinked/disabled and verify provider settings before any separately
authorized activation. No provider calls or billing changes were made here.

## Existing and new controls

Existing controls include authenticated retrieval, source visibility and
revocation checks, citation validation, the 768-dimensional
`gemini-embedding-001` index, server-side provider keys, fixed provider
ordering, a per-user message quota and a private-context exclusion. The old
provider cooldown lived in process memory and could not coordinate instances.

The new private PostgreSQL tables serialize quota reservations on a shared
configuration row. Each accepted request consumes a UTC-day user and global
slot, even when processing fails. A two-minute request lease limits a user
to one in-flight request and the installation to four. Provider-specific
30-second leases serialize outbound calls across instances. Each attempt
reserves its conservative input-byte estimate plus the output cap before
calling the provider. Failed and timed-out requests are not refunded.
Embedding calls use a separate budget, and indexing locks a source while
checking its SHA-256 content hash. Unchanged ready sources skip indexing;
failed indexing does not publish a partial version.

Defaults are five requests per member, 20 per MFA-verified Admin and 50
globally per UTC day. Provider request/token ceilings per day are Gemini
20/200,000, Groq 20/200,000, OpenRouter 10/100,000 and Gemini embedding
60/300,000. A prompt is capped at 16,000 UTF-8 bytes including a safety
allowance and generation at 900 output tokens. Embedding inputs are capped
at 12,000 bytes. These are conservative application budgets, not provider
billing meters. Trusted database operators can adjust the bounded values in
`private.copilot_budget_config` and `private.copilot_provider_limits`.
Existing message-level limits still apply.

## Fallback and cooldown

After permission-aware retrieval, generation tries Gemini, then the approved
Groq model, then the explicitly free OpenRouter model. One attempt per
configured provider is allowed. HTTP 408/425/429/5xx and network failures
can fall through; authentication failures stop that request and place the
provider on cooldown. Retry-After, supported reset headers and Google retry
details inform cooldowns, bounded to seven days. A missing reset uses a conservative 60 seconds.
After expiry a single lease permits a new attempt. A crash leaves the lease
to expire. No provider error body is logged. OpenRouter requests specify zero
maximum price and disable provider fallbacks; responses without a free model
identifier or with nonzero reported cost are rejected. These controls cannot
undo a charge already made by a misconfigured external account.

## Configuration

Use server-only environment variables. Leave external processing disabled
for the initial deployment.

| Variable | Default / purpose |
| --- | --- |
| `COPILOT_EXTERNAL_PROCESSING_ENABLED` | `false`, master switch |
| `COPILOT_BILLING_DISABLED_CONFIRMED` | `false`, operator confirmation |
| `COPILOT_GEMINI_FREE_TIER_CONFIRMED` | `false`, Gemini eligibility |
| `COPILOT_GROQ_FREE_TIER_CONFIRMED` | `false`, Groq eligibility |
| `COPILOT_OPENROUTER_FREE_TIER_CONFIRMED` | `false`, OpenRouter eligibility |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | empty, server-only |
| `GROQ_FREE_MODEL_ID` | exact allowlisted model ID |
| `OPENROUTER_FREE_MODEL_ID` | `google/gemma-4-31b-it:free`; automatic routing is disabled |
| `COPILOT_PRIVATE_CONTEXT_ENABLED` | keep `false` |
| `COPILOT_APPROVED_PUBLIC_CACHE_QUESTION_HASHES` | empty; comma-separated SHA-256 hashes of reviewed exact public questions |
| `SUPABASE_SECRET_KEY` | server-only credential for restricted RPCs |

Caching is off until exact public questions are approved. Entries expire
after one hour and are capped at 100. Cache keys include evidence versions
and content fingerprints. Reads recheck public, published, ready sources
and chunk fingerprints; revoked or changed evidence invalidates the entry.
No private questions or evidence are cached. Cache lookup follows query
embedding and retrieval, so it saves generation calls rather than embedding
calls.

The MFA-protected `/admin/copilot-usage` page shows UTC usage, provider
attempt outcomes, cooldowns, embedding usage and cache hits. It exposes no
prompts, source text, keys or provider error bodies. Requests interrupted
before settlement may remain without an outcome; reservations still count.

## Zero-cost activation requirements

Check account-level controls manually before enabling any provider. Gemini
free-tier eligibility is project dependent, and linking billing can enable
paid usage. Groq limits are account/model dependent. OpenRouter free routing
has separate rate and credit limits; do not purchase credits or enable paid
routing. Free availability is not guaranteed. Refer to the official
[Gemini billing guide](https://ai.google.dev/gemini-api/docs/billing),
[Groq rate limits](https://console.groq.com/docs/rate-limits) and
[OpenRouter limits](https://openrouter.ai/docs/api/reference/limits).
Do not introduce paid queues, caches or monitoring. Vercel and Supabase
usage must remain within their free allowances, with billing disabled.

## Validation and limitations

Run `node scripts/phase16-local-validation/d2-1-quota.mjs --all` for
isolated PostgreSQL/WASM migration replay, D2 privacy and quota assertions,
and the rollback-only historical suites. The harness remaps pinned Testing
identities to synthetic local identities in memory. Run the Node test suite,
lint, nonincremental typecheck and production build separately.

The local WASM engine uses one database session. SQL tests verify lease
exclusion and limit boundaries sequentially, and mocked provider tests
exercise concurrent calls. Independent PostgreSQL-session contention and
hosted serverless behavior remain unverified. Validate those on an isolated
multi-session PostgreSQL environment before enabling external processing.
Provider reset formats and token accounting can change; budget reservations
are conservative and may exhaust early. Operator retention/pruning of
historical daily counters remains necessary. No live provider, hosted
database or billing verification was performed.

The final local run passed 40 migration replays, 37 D2 privacy checks,
38 D2.1 checks, the historical rollback suites, 79 Node tests, lint,
nonincremental typecheck, production build and `git diff --check`.
The earlier ESM-only command reported 71 and omitted eight CommonJS tests.
The complete `node --test` discovery passed 79 tests, six more than the D2
checkpoint. No test declarations were removed.

### D2.2 independent-session validation

Native PostgreSQL validation is **blocked**. No `initdb`, `pg_ctl`,
`pg_config`, PostgreSQL service or container runtime was available locally.
The guarded native harness stopped before creating a cluster. The 40-migration
replay and regression results above used the single-session PostgreSQL/WASM
engine. They do not establish independent-session concurrency correctness.

The prepared, unverified native harness is
`node scripts/phase16-local-validation/d2-2-postgres-concurrency.mjs`.
It requires an existing local PostgreSQL installation with the `vector`,
`pgcrypto` and `btree_gist` extensions. Set `PG_BIN` to its binary directory
if it is not on PATH. It initializes a disposable loopback-only cluster,
checks its data directory, tests blocking between independent sessions and
removes the cluster after stopping it. No hosted DSN is accepted. Review
and execute it on a machine with those prerequisites before activation.

The review added fail-closed checks for a missing budget configuration and
SQL assertions for RLS, definer ownership, search paths, and effective RPC
permissions. The proposed D2.1 migration remains unapplied.
