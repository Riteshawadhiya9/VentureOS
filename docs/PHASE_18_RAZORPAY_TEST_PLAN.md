# Phase 18A Razorpay Test Mode

## Scope

The local foundation implements one-time mentor consultation checkout for INR 49. A captured payment creates a pending mentorship request; the mentor still accepts or declines through the existing workflow. Existing bookings remain valid. The proposed migration blocks new unpaid booking inserts, including the legacy `manage_mentorship('request', …)` path.

The demo prices for a 7-day featured startup (INR 29) and job (INR 19) are defined in server code. Their checkout, entitlement and expiry handling are deferred. No charges for those products can be initiated.

## Test configuration

Create API keys in the Razorpay Dashboard with **Test Mode** selected. Use the ignored `.env.testing.local` privately. Never paste or commit values.

```dotenv
RAZORPAY_TEST_MODE_ENABLED=false
RAZORPAY_TEST_KEY_ID=
RAZORPAY_TEST_KEY_SECRET=
RAZORPAY_TEST_WEBHOOK_SECRET=
```

The key ID must start with `rzp_test_`. The webhook secret is a separate value chosen in the Test Mode webhook configuration. Keep all secrets server-only. The existing Testing Supabase URL must be `https://<testing-project-ref>.supabase.co`, with its server-only `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` configured privately for the restricted RPCs. The integration stays disabled unless the Testing URL, test key prefix, secrets and explicit enable flag all match. Do not enter live keys.

After separate approval to apply the migration to Testing, validate it and the rollback-only regression scripts in an isolated PostgreSQL/Supabase environment. Configure automatic capture in Test Mode. Only then enable `RAZORPAY_TEST_MODE_ENABLED=true` locally for an explicitly approved test checkout.

## Webhooks and recovery

The endpoint is `/api/payments/razorpay/webhook`. Razorpay requires a publicly reachable HTTPS URL, for example `https://YOUR-APPROVED-TEST-HOST/api/payments/razorpay/webhook`. A localhost URL cannot receive provider webhooks. Use only an approved temporary HTTPS endpoint pointing to the Testing app, and register `payment.captured` in the Test Mode dashboard. No tunnel or external account is created here.

The endpoint checks the HMAC over the raw body with the separate webhook secret, bounds the body, and verifies the captured payment through the Test Mode API. Database uniqueness and a transaction protect replay and duplicate fulfillment. The checkout callback also validates its signature and checks the captured payment, order, currency and amount. Browser-supplied prices are never accepted.

Checkout reservations expire after 15 minutes. Late captures or unavailable slots enter `review` without creating a booking. An interrupted order creation can leave a `creating` row; operators should check the Test Mode dashboard using the local order UUID as the receipt before any manual reconciliation. Review captured payments and perform any needed Test Mode refund through the authorized dashboard. Do not manually mark a booking paid or retry an uncertain charge. Cancellation and decline do not automatically refund payments. Monitor webhook retries and reconcile outstanding orders before enabling additional test traffic.

## Validation

Node tests cover signature binding, raw webhook integrity and captured-payment checks. `supabase/tests/phase18_razorpay_regression.sql` checks database guards, ownership, deduplication, expiry and replay using simulated captures. The Phase 9 rollback test uses a transaction-local simulated capture for successful requests. Phase 18B ran the payment regression and existing rollback suites on isolated PostgreSQL 17 with synthetic Supabase schemas. The Phase 16 pgvector suite passed separately. Independent sessions checked competing checkout, fulfillment replay and slot withdrawal. The migration was applied to VentureOS-Testing only; all 34 versions match and the dry run is up to date. No Razorpay API calls were made. Real checkout, capture and webhook delivery remain unverified.

Official references

- [Razorpay Web Standard Checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/)
- [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test/)

### Phase 18D — Webhook reliability (local proposal)

- The old webhook awaited a Razorpay API lookup and fulfillment before responding. The new handler verifies the raw-body HMAC and commits a normalized receipt to a service-only PostgreSQL inbox before acknowledging it. No raw body, signature, secret, or private payment details are logged. Failed persistence returns 503.
- The separate Testing worker polls a protected local endpoint. PostgreSQL leases jobs with row locks, a unique event ID and a fencing token. Failed attempts back off; abandoned leases are reclaimed; eight attempts or a fulfillment conflict move the job to review. Payment lookup, amount/currency/order checks and the existing atomic booking RPC remain mandatory. Retries after fulfillment use the existing idempotent RPC.
- Local isolated PostgreSQL/pgvector replay of all 35 proposed migrations and 17 webhook assertions passed. Tests include duplicate/conflicting receipts, retry delay, expired leases, stale workers and restricted privileges. Node tests cover signature rejection, persistence failure and worker failure. No remote migration was applied.
- The existing INR 49 Test Mode payment was independently read back as captured, matched to the local order and one booking. No provider webhook event is recorded for it. The checkout callback had already fulfilled it; do not create another payment or manufacture a provider event. The current restricted tunnel accepted an unsigned probe with 400 and blocked unrelated routes with 404. This proves reachability, not provider delivery.

#### Activation and recovery

The new migration `20261218172322_phase18_webhook_reliability.sql` requires separate Testing approval. Until applied, the updated handler returns 503 for valid events because the inbox RPC is unavailable. The existing tunnel is temporary and may change. Verify the target and dry run before applying. Configure a fresh random server-only `RAZORPAY_TEST_WORKER_SECRET` (at least 32 characters) privately in `.env.testing.local`, restart the Testing app, and run `node scripts/phase18-webhook-worker.mjs` in a separate supervised terminal. The script targets only 127.0.0.1:3108; the restricted tunnel must expose only the webhook route. Use `--once` for a single poll. Keep the worker running and monitor pending, expired processing and review rows. A stopped worker leaves durable jobs pending; restarting resumes processing.
- Review exhausted or conflicting jobs and the provider's captured payment before any authorized operator requeue or refund. Never mark a booking paid manually. Do not replay an unsigned payload or invent a provider event. An already fulfilled payment needs no second booking. Provider delivery/retry of the original event remains unverified; use provider support or an available Test Mode redelivery facility after the new inbox is active.

## Phase 18 — Development merge readiness

Payment is disabled by default. The ignored Testing environment has also been switched off. The server requires explicit opt-in, the exact Testing Supabase URL, a Test Mode key ID and server-only secrets. No live keys or billing are supported. Featured startup and job payments remain deferred.

Testing confirmed two separate INR 49 Test Mode captures and one matching booking per order. Checkout callbacks fulfilled them. Genuine provider webhook delivery and genuine-event worker processing remain unverified. Signed synthetic replay and interrupted-lease recovery passed separately. Preserve both linked payment, booking and slot records for reconciliation. The Phase 18F synthetic notification was removed. Do not create another payment to resolve this gap.

The applied Phase 18 database migration requires captured payment for all new bookings, including legacy booking RPC paths. With payments disabled, new consultation requests are unavailable. Existing bookings remain readable. This is an operational limitation of the current schema and must be accepted for development integration. A production release needs a separately reviewed payment and recovery decision.

### Restart Testing only with explicit authorization

Use free local resources only. Never enable billing or use live credentials. Keep secrets in the ignored `.env.testing.local` file. Pin `NEXT_PUBLIC_SUPABASE_URL` to `https://<testing-project-ref>.supabase.co`. Set the Test Mode key ID, key secret, webhook secret and a random server-only `RAZORPAY_TEST_WORKER_SECRET` of at least 32 characters. Set `RAZORPAY_TEST_MODE_ENABLED=true` only for the approved testing window. Do not print or share any values.

Run each command in a separate local terminal from the repository root.

```powershell
node scripts/phase18-testing-server.mjs
node scripts/phase18-webhook-proxy.mjs
node scripts/phase18-webhook-worker.mjs
cloudflared tunnel --url http://127.0.0.1:3109
```

The last command uses a free Cloudflare Quick Tunnel for testing. Install cloudflared from the official Cloudflare download page if needed. The proxy exposes only POST `/api/payments/razorpay/webhook`; never tunnel port 3108 directly. Quick Tunnel URLs change on restart. In Razorpay **Test Mode** only, verify the webhook URL and `payment.captured` subscription and privately match the webhook secret. Confirm an unsigned POST is rejected and unrelated routes return 404. This does not establish provider delivery.

For an existing captured payment, use supported provider replay or support if available. Confirm a signed receipt, completed inbox job, matching event and one booking. Retain linked records until reconciliation is resolved. Never fabricate provider events or retry a payment. A stopped worker leaves durable jobs for a later authorized restart. Review exhausted jobs and provider state before any operator recovery.

Stop the tunnel, proxy, worker and app with Ctrl+C. Set the Testing enable flag back to false. The old public URL will stop working; disable or update the obsolete Test Mode webhook in the dashboard as an authorized operator. With the flag off, the handler returns 503 and the worker cannot process events. No paid hosting or queues are required.

References
- [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)
- [Cloudflare downloads](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)
