# VentureOS demonstration guide

## Preparation

1. Use an approved local or VentureOS-Testing environment with synthetic data.
   Verify the project URL before starting. Never use Production for a demo.
2. Prepare separate completed Founder, Investor, Mentor and Talent accounts,
   plus a trusted-provisioned Admin with a verified TOTP factor. Keep
   credentials and authenticator codes private. Use separate browser profiles
   or sign out between roles.
3. Prepare a published startup and job, a private synthetic PDF deck and resume,
   an accepted connection, and mentor availability. Use only approved test
   fixtures. The [deployment guide](PHASE_20_DEPLOYMENT_GUIDE.md) explains
   environment and Admin prerequisites.
4. Leave Razorpay and external AI processing off. A free booking requires
   separate Testing-only server and database switches. Enable it only in an
   authorized Testing window and disable both afterward. Without that approval,
   show availability and existing history without submitting a new booking.

## Walkthrough

### 1. Founder

1. Sign in and open `/dashboard/founder`. Show owned startup and job metrics.
2. Open `/dashboard/startups`, create a synthetic draft and publish it when
   ready. Show the published entry in `/startups`.
3. Use `/dashboard/pitch-decks` to upload a synthetic PDF. Explain that the
   bucket is private. Review a request from the Investor in the next step.
4. Create and publish a job at `/dashboard/jobs/new`. Review the Talent
   application at `/dashboard/jobs` after step 4 below.

### 2. Investor

1. Open `/dashboard/investor` and browse `/startups`. Save or record interest
   in the synthetic startup.
2. Request deck access. Return to the Founder account to make the decision,
   then reopen as the Investor. Only an active, approved grant permits a
   private viewer URL. Revoke access after the demonstration.
3. Show `/connections` and accept a pending request from its recipient.
   Open `/messages` with the accepted participant and send a short synthetic
   message. Accepted connections are terminal in the current workflow.

### 3. Talent

1. Open `/dashboard/talent` and `/dashboard/resumes`. Upload a synthetic PDF.
2. Browse `/jobs`, open the published job and apply once using the owned
   resume. Show the application in `/applications`. Repeating it should not
   create a duplicate.
3. Return to the Founder to review the application, then show the status and
   notification as Talent. Open `/funding` to save and track a published
   opportunity. The external application happens on the provider's site.

### 4. Mentor

1. Open `/dashboard/mentor` and manage availability in `/bookings`.
2. In an approved free-demo Testing window, have Talent open the mentor's
   booking page and select **Free Demo Booking**. As Mentor, accept or decline
   the request in `/bookings`. Demonstrate cancellation and the corresponding
   notification. No payment is created.
3. Show `/notifications` and mark an update read. Open `/community` to
   demonstrate a synthetic post or comment, a like and a report.

### 5. Admin

1. Sign in with the provisioned Admin account, complete the TOTP challenge
   privately and open `/admin`. An AAL1 session cannot perform Admin actions.
2. Resolve or dismiss the synthetic report with a reason. Show the audit
   record and reporter notification. Verification approvals are paused;
   rejection remains available.
3. Open `/admin/funding` for curated listings and `/admin/knowledge` for
   approved public sources. Demonstrate Copilot at `/copilot` only when
   separately configured with approved free providers and synthetic/public
   evidence. Otherwise explain the disabled state.

## Close the session

Remove only the synthetic records and objects created for this demo using
approved workflows. Disable the Testing demo switches, sign out of all
contexts and confirm no synthetic fixtures remain. Never expose secrets,
private documents or TOTP codes on screen. Genuine Razorpay webhook delivery
is unverified; payments remain disabled. See [progress](PROGRESS.md) for
the distinction between prior test evidence and current configuration.
