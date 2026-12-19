# VentureOS routes

Routes are defined under `src/app`. Page access is checked on the server
and sensitive data access is enforced by PostgreSQL policies. A visible link
does not grant access.

## Public and authentication

| Route | Purpose |
| --- | --- |
| `/` | Landing page with explicitly illustrative preview content |
| `/startups`, `/startups/[slug]` | Published startup discovery and detail |
| `/investors`, `/investors/[id]` | Investor discovery and permitted profile fields |
| `/jobs`, `/jobs/[id]` | Published jobs |
| `/mentors`, `/mentors/[id]` | Mentor directory and profile |
| `/funding`, `/funding/[id]` | Published opportunities |
| `/sign-in`, `/sign-up` | Password and Google authentication |
| `/forgot-password`, `/reset-password`, `/verify-email` | Account recovery and confirmation |
| `/auth/callback`, `/auth/continue`, `/auth/sign-out` | Session exchange, role routing and logout |
| `/onboarding/role`, `/onboarding/profile` | Confirmed member onboarding |
| `/mfa` | Authenticator enrollment and challenge |

## Member workflows

| Route | Access and purpose |
| --- | --- |
| `/dashboard`, `/dashboard/[role]` | Role redirect and authorized dashboard |
| `/dashboard/startups`, `/dashboard/startups/new`, `/dashboard/startups/[id]/edit` | Founder-owned startups |
| `/dashboard/pitch-decks` | Founder private deck management |
| `/dashboard/jobs`, `/dashboard/jobs/new`, `/dashboard/jobs/[id]/edit`, `/dashboard/jobs/[id]/applications` | Founder-owned jobs and application review |
| `/dashboard/resumes`, `/applications` | Talent-owned resumes and applications |
| `/mentors/[id]/book`, `/bookings` | Eligible member requests and participant booking history |
| `/connections`, `/messages` | Own connection requests and accepted-participant conversations |
| `/saved`, `/settings` | Owned saves, profile and account settings |
| `/community`, `/community/[id]` | Authenticated feed and threads |
| `/notifications` | Recipient-only inbox |
| `/copilot`, `/copilot/sources` | Authorized chat history and source consent controls |

## Administration and API

| Route | Access and purpose |
| --- | --- |
| `/admin` | Trusted Admin with live MFA for moderation and audit |
| `/admin/funding` | Admin funding curation |
| `/admin/knowledge` | Admin public knowledge-source management |
| `/api/pitch-decks/[id]/open` | Authorized short-lived private deck URL |
| `/api/resumes/[id]/open` | Authorized short-lived private resume URL |
| `/api/payments/razorpay/webhook` | Signed Test Mode webhook ingress |
| `/api/internal/payments/razorpay/process` | Secret-protected payment worker endpoint |

Most mutations are server actions, not public REST endpoints. Razorpay routes
require explicit Testing configuration. Free demo booking requires separate
Testing-only switches and is disabled by default. Verification approvals
remain paused. See [architecture](ARCHITECTURE.md) and
[database schema](DATABASE_SCHEMA.md) for security boundaries.

The callback and private document viewers use GET. Sign-out, webhook ingress
and the internal payment worker use POST. The worker requires its server-only
authorization secret; webhook ingress verifies the raw-body signature.
