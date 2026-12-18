# VentureOS Routes

Status: Phases 10–12 development code is merged. Phase 13 messaging is on `feature/phase-13-messaging` and validated in Testing. Production deployment remains pending.

## Public and discovery routes

| Route | Access | Stitch reference |
|---|---|---|
| `/` | Public | `page_01_ventureos_landing_page` |
| `/startups` | Public | `page_02_explore_startups` |
| `/startups/[slug]` | Published startup fields | `page_03_startup_details` |
| `/investors` | Public | `page_04_investor_discovery` |
| `/investors/[id]` | Published investor fields | `investor_profile` |
| `/jobs` | Public | `page_05_talent_marketplace` |
| `/jobs/[id]` | Public; Talent applies when signed in | `job_details` |
| `/mentors` | Public | `page_06_mentorship_directory` |
| `/mentors/[id]` | Public | `mentor_profile` |
| `/mentors/[id]/book` | Authenticated | `book_mentorship_session` |
| `/funding` | Public published opportunities; live search, deadline filter, sort, pagination | `page_07_funding_opportunities` |
| `/funding/[id]` | Published detail; signed-in users save and track their own status | `funding_opportunity_details` |
| `/community` | Authenticated paginated feed; member posts, likes, reports | `page_08_community_feed` |
| `/community/[id]` | Authenticated post thread; comments, author controls, likes, reports | `page_08_community_feed` |

## Auth and onboarding

| Route | Access | Stitch reference |
|---|---|---|
| `/sign-in` | Guest | `page_14a_sign_in` |
| `/sign-up` | Guest | `page_14b_create_account` |
| `/forgot-password` | Guest | `page_14c_forgot_password` |
| `/verify-email` | Account owner | `page_14d_email_verification` |
| `/onboarding/role` | Authenticated | `page_14e_select_user_role` |
| `/onboarding/profile` | Authenticated | `page_14f_multi_step_profile_setup` |
| `/auth/callback` | Technical auth callback | No separate supplied screen |

## Role dashboards and authenticated workflows

| Route | Access | Stitch reference |
|---|---|---|
| `/dashboard/founder` | Founder | `page_09_founder_dashboard` |
| `/dashboard/investor` | Investor | `page_10_investor_dashboard` |
| `/dashboard/mentor` | Mentor | `mentor_dashboard` |
| `/dashboard/talent` | Talent | `talent_dashboard` |
| `/dashboard/startups` | Founder; owned records | Founder management list |
| `/dashboard/startups/new` | Founder | `create_startup` |
| `/dashboard/startups/[id]/edit` | Startup owner | `edit_startup_profile` |
| `/dashboard/pitch-decks` | Founder | `pitch_deck_manager` |
| `/api/pitch-decks/[id]/open` | Owner or currently approved Investor; 60-second private signed redirect | Technical viewer route |
| `/dashboard/jobs` | Founder; owned listings | Founder management list |
| `/dashboard/jobs/new` | Founder | `create_edit_job_listing` |
| `/dashboard/jobs/[id]/edit` | Job owner | `create_edit_job_listing` |
| `/dashboard/jobs/[id]/applications` | Job owner | `manage_job_applications` |
| `/dashboard/resumes` | Talent; owned private PDFs | Resume manager |
| `/api/resumes/[id]/open` | Talent owner or Founder with a linked application; 60-second private signed redirect | Technical viewer route |
| `/connections` | Authenticated; own received/sent/accepted requests | `connections_requests` |
| `/messages` | Accepted participants | `page_11_real_time_messaging` |
| `/notifications` | Authenticated recipient | `notifications_centre` |
| `/saved` | Authenticated owner; startup watchlist actions require Investor | `saved_items` |
| `/people/[id]` | Published profile / permitted actions | `public_user_profile` |
| `/settings` | Authenticated owner | `account_settings` |

## AI and admin

| Route | Access | Stitch reference |
|---|---|---|
| `/copilot` | Confirmed, completed member; owner-only saved history | `page_12_venture_copilot_ai` |
| `/copilot/sources` | Confirmed Founder/Talent; own active deck/resume only | Private source consent/revocation |
| `/admin` | Server-verified admin; live verification and report queues, audit log | `page_13_admin_dashboard` |
| `/admin/funding` | Server-verified Admin; create, edit, publish, archive sourced programs | Phase 11 extension of Admin console |
| `/admin/knowledge` | MFA-verified Admin | `rag_knowledge_base_manager` |

Phase 16 routes are implemented locally. The associated database migration is still proposed and unapplied; Copilot requires the approved schema and explicitly configured server-only providers before it can answer requests.

## Shared state routes

Every core route needs loading, empty, error, success, and permission-denied states. The supplied `error_empty_states` screen is a visual reference for 404, access denied, server error, skeleton, and empty search states.

## Route implementation rules

- Route access is enforced server-side; hidden navigation is not authorization.
- Dynamic data uses IDs/slugs and validates ownership/visibility on every read/write.
- Preserve the supplied navigation hierarchy, but replace static HTML links with approved route contracts.
- Record any route mismatch with Stitch in `docs/PROGRESS.md` and seek approval before a major visual change.

## Phase 14 additions

| Route | Access | Purpose |
| --- | --- | --- |
| `/applications` | Authenticated Talent | Own job applications and statuses |
| `/notifications` | Authenticated recipient | Paginated private inbox and read controls |
