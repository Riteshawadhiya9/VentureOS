# Supabase Auth configuration

## Application behavior

VentureOS supports email/password and Google OAuth. Confirmed users choose
one non-Admin role during onboarding. A trusted operator provisions Admins
and binds a verified TOTP factor. The Admin dashboard and privileged
operations require the matching live AAL2 session.

The callback at `/auth/callback` exchanges a PKCE code or verifies supported
email token hashes. It accepts only safe same-origin relative destinations.
An OAuth cancellation or exchange failure returns to sign-in with a safe
error. Email confirmation and recovery failures return to the appropriate
account page. Never log tokens or codes.

## Project configuration

1. In the approved local/Testing project, set the Auth Site URL and allowlist
   the exact application callback origin. For local development this is
   `http://localhost:3000/auth/callback`. Confirm the actual port and origin
   if using a different server. See
   [redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls).
2. For Google, register the Supabase project callback
   `https://<project-ref>.supabase.co/auth/v1/callback` with the Google OAuth
   web client. Configure the client credentials privately in the Supabase
   Google provider. The application callback is a separate allowlist entry.
   See [Google setup](https://supabase.com/docs/guides/auth/social-login/auth-google).
3. Keep email confirmation enabled. Configure approved custom SMTP and verify
   signup, resend and recovery delivery with controlled inboxes. Default SMTP
   is restricted. Check sender authentication, quotas and bounce logs.
   See [SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp).
4. Verify Admin TOTP enrollment and trusted operator binding after approved
   migrations. Test AAL1 denial and fresh AAL2 access. For factor loss, use
   the reviewed recovery procedure in the deployment guide.

Production configuration is a separate release gate. Do not change it as
part of local setup. Never share credentials, recovery links or TOTP secrets.
