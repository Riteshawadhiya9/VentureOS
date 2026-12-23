# Vercel Testing-only setup

This is a preparation guide, not deployment authorization. Use an eligible
personal, non-commercial Vercel Hobby account and the existing Supabase Free
Testing project. Stop if the dashboard requires a paid plan, trial, payment
method or chargeable add-on. Free allowances have limits and availability can
change. Review current [Hobby limits](https://vercel.com/docs/plans/hobby).

## Local safeguards

`vercel.json` disables automatic Git deployments on every branch. It takes
effect only after the configuration is present in the deployed repository.
It does not prevent an authorized manual deployment or deploy hook. Remove
unapproved hooks and review other integrations in the dashboard. `.vercelignore`
excludes local environment files, backups and Supabase files from CLI uploads.
Never upload an environment file or connect the Production Supabase project.

## Dashboard steps

1. Confirm the intended personal Hobby account and free limits. Do not select
   Pro, start a trial, enable billing or add paid integrations.
2. Select **Add New → Project**, choose the private VentureOS repository and
   inspect the import screen. Importing and selecting **Deploy** can immediately
   build a deployment. Stop before that button until deployment is separately
   approved and this configuration is on the reviewed Git ref.
3. Use the Next.js preset, repository root, Node.js 22, install command
   `npm ci` and build command `npm run build`. Leave output directory at the
   Next.js default. Do not set `VENTUREOS_BUILD_DIR` or add migration commands.
4. In **Environment Variables**, enter the Testing values privately for the
   intended Preview environment only. Never copy `.env.local` or
   `.env.testing.local` into the dashboard or repository. See the table below.
5. In **Settings → Git**, verify automatic deployments are disabled and no
   deploy hooks exist. Check connected integrations and any other CI systems.
   For a manual preview, use an explicitly approved deployment from the reviewed
   revision. Do not use `--prod`. If import cannot be completed without an
   initial deployment, stop and obtain approval first.
6. After separate approval, verify the resulting URL, Testing identity and
   disabled features before sharing. Review usage and stop if free limits are
   approached. A preview URL may be public unless Vercel Authentication is
   enabled. Do not use paid protection features.

## Preview environment values

| Variable | Setting |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://pfqiqtftlzzotprljjin.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Matching Testing publishable key, entered privately |
| `SUPABASE_SECRET_KEY` | Matching Testing server-only secret if server-side upload/quota operations require it; never prefix with `NEXT_PUBLIC_` |
| `COPILOT_EXTERNAL_PROCESSING_ENABLED` | `false` |
| `COPILOT_PRIVATE_CONTEXT_ENABLED` | `false` |
| `COPILOT_BILLING_DISABLED_CONFIRMED` | `false` |
| `RAZORPAY_TEST_MODE_ENABLED` | `false` |
| `DEMO_BOOKING_ENABLED` | `false` |

Omit provider API keys, Razorpay credentials and worker secrets. Do not set
Production-scoped variables. Check the Testing project's current schema and
security settings before future approved use. Changes to environment variables
apply to new deployments only.

## Google OAuth and email

In Google Auth Platform, the web client's authorized redirect URI is
`https://pfqiqtftlzzotprljjin.supabase.co/auth/v1/callback`. In Supabase Testing
**Authentication → URL Configuration**, allowlist the exact application URL
`https://<approved-preview-host>/auth/callback` after the host is known. Use a
stable approved hostname and avoid broad wildcards. Configure the Google
provider credentials privately in Testing only, and keep the consent screen
test-user restrictions in mind. The application computes its callback from the
current origin. Verify signup, recovery, Google login and Admin MFA separately
after approval. Do not change Production Auth or SMTP.

## Worker and cron

The Razorpay retry worker is a separate long-running process and cannot run
continuously in a Vercel Function. Hobby cron runs at most daily, with hourly
precision, and is unsuitable for timely payment reconciliation. This preview
keeps payments disabled and schedules no jobs. Do not enable payment processing
until a separately approved, reliable zero-cost worker and webhook validation
are available. See [Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing).

References: [Git configuration](https://vercel.com/docs/project-configuration/git-configuration),
[environment variables](https://vercel.com/docs/environment-variables),
[Google Auth setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google),
[redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
