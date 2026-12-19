# VentureOS

VentureOS is a startup ecosystem workspace for founders, investors, mentors
and talent. It brings discovery, introductions, recruitment and mentorship
into one role-aware application. The project addresses fragmented workflows
and the difficulty of sharing private material with the right people.

## Features and roles

| Role | Main workflows |
| --- | --- |
| Founder | Create and publish startups, manage jobs, review applications and control private deck access |
| Investor | Discover startups, record interest, connect and request access to decks |
| Mentor | Publish availability, manage eligible booking requests and participate in conversations |
| Talent | Maintain a profile and private resume, apply to jobs and track applications |
| Admin | Moderate reports, manage funding listings and curated knowledge sources with MFA |

Members can use the community feed, participant-only messaging, notifications,
funding tracking and role dashboards. Public directories show published
records. Verification approvals are paused; rejection and report moderation
remain available. Admin access requires trusted provisioning and TOTP MFA.

Venture Copilot supports permission-aware retrieval and cited answers when
explicitly configured. External processing is disabled by default. Razorpay
Test Mode and free demo booking are disabled by default; paid fulfillment
requires a captured payment. See [limitations](#known-limitations).

## Stack

Next.js App Router, React, TypeScript, Tailwind CSS and Node.js 22;
Supabase Auth, PostgreSQL with RLS and pgvector, Storage and Realtime.
GitHub Actions runs lint, typecheck, Node tests and the production build.

## Architecture

```mermaid
flowchart TD
  B[Browser] --> N[Next.js pages, actions and routes]
  B --> R[Supabase Realtime]
  N --> A[Supabase Auth]
  N --> P[PostgreSQL: RLS, constraints, RPCs]
  N --> S[Supabase Storage]
  R --> P
  N -. optional approved public context .-> L[Free-tier AI providers]
  P --> V[pgvector retrieval]
  N --> V
```

Sensitive operations recheck the authenticated user and database permissions.
Private document routes issue short-lived signed URLs after authorization.
Provider and operator keys stay on the server.

## Local setup

1. Install Node.js 22 and npm. From the repository root run `npm ci`.
2. If `.env.local` does not exist, copy `.env.example` to it. Set the
   Supabase URL and publishable key for an approved **local or Testing**
   project. Keep secrets in the ignored file and never paste them into issues.
3. Use a local Supabase stack for a fresh database, or an already provisioned
   Testing project with the reviewed migrations. Follow
   [Supabase setup](docs/SUPABASE_SETUP.md) and
   [Auth configuration](docs/AUTH_CONFIGURATION.md). Verify the target before
   any migration command. Never run reset or push against Production.
4. Run `npm run dev` and open `http://localhost:3000`. Sign up, confirm email
   and complete onboarding. Admins require the trusted operator procedure in
   the [deployment guide](docs/PHASE_20_DEPLOYMENT_GUIDE.md).

For local checks run `npm run lint`, `npx tsc --noEmit --incremental false`,
`node --test`, `npm run build` and `git diff --check`. Keep development and
production builds in separate output directories if running concurrently.

## Environment variables

| Variables | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project URL and public client key |
| `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` | Server-only privileged operations, including managed uploads and Copilot persistence |
| `COPILOT_EXTERNAL_PROCESSING_ENABLED`, `COPILOT_PRIVATE_CONTEXT_ENABLED` | Explicit processing gates; leave false for ordinary setup |
| `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY` | Optional server-only AI credentials |
| `COPILOT_GEMINI_FREE_TIER_CONFIRMED`, `COPILOT_GROQ_FREE_TIER_CONFIRMED`, `COPILOT_OPENROUTER_FREE_TIER_CONFIRMED` | Explicit free-tier confirmations for optional providers |
| `GROQ_FREE_MODEL_ID`, `OPENROUTER_FREE_MODEL_ID` | Allowed free model identifiers |
| `COPILOT_ALLOWED_SOURCE_HOSTS`, `COPILOT_ALLOWED_PDF_HOSTS` | Approved HTTPS source host allowlists |
| `RAZORPAY_TEST_MODE_ENABLED`, `RAZORPAY_TEST_KEY_ID`, `RAZORPAY_TEST_KEY_SECRET`, `RAZORPAY_TEST_WEBHOOK_SECRET`, `RAZORPAY_TEST_WORKER_SECRET` | Optional Testing-only payment and worker configuration |
| `DEMO_BOOKING_ENABLED` | Testing-only server switch; the database switch must also be enabled |

Only the URL and publishable key belong in public variables. Leave optional
features disabled unless separately approved. The ignored `.env.testing.local`
is for authorized Testing harnesses only.

## Screenshots

Public landing page, captured locally with placeholder configuration. The
landing page labels illustrative content as a demo preview.

![Desktop landing page](docs/screenshots/landing-desktop.png)

![Mobile landing page](docs/screenshots/landing-mobile.png)

## Demonstration

Follow the [five-role demo guide](docs/DEMO_GUIDE.md) with synthetic Testing
accounts and records. The [interview guide](docs/INTERVIEW_GUIDE.md) explains
the design and includes 50 practice questions. See [routes](docs/ROUTES.md),
[architecture](docs/ARCHITECTURE.md), [schema](docs/DATABASE_SCHEMA.md) and
[progress](docs/PROGRESS.md) for implementation and validation evidence.

## Known limitations

- Production is not deployed or approved. Human review, SMTP delivery,
  OAuth configuration, backup/restore and trusted Admin provisioning remain
  release gates. See the [deployment guide](docs/PHASE_20_DEPLOYMENT_GUIDE.md).
- Real verification approvals are paused pending a private evidence-review
  workflow. Admin rejection and report moderation remain available.
- Live Razorpay webhook delivery remains unverified. Payments are off and
  live payments are unsupported. Free bookings are restricted to explicitly
  enabled Testing sessions.
- AI availability and free quotas vary. Gemini generation had intermittent
  failures in prior testing. Private documents are not sent to external AI
  providers in the approved configuration.
- Free hosting has usage limits; custom SMTP and sender-domain readiness are
  unverified for Production. No paid services are required or activated here.
