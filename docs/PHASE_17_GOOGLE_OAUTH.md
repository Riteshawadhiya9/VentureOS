# Phase 17A Google OAuth

Google sign-in uses the existing Supabase Auth PKCE callback and session cookies. New users continue to role onboarding. Existing users return to their database-backed dashboard. Admin access still requires the existing approved MFA factor and AAL2 session. Google identity metadata never selects a VentureOS role.

## Testing setup

Use the VentureOS-Testing project `<testing-project-ref>` only. No production settings or billing changes are authorized.

1. In Google Cloud Console, select or create a project and configure Google Auth Platform branding, audience and contact information. For an external app in Testing, add the intended Google test accounts. Request only basic sign-in scopes.
2. Create an OAuth client with application type **Web application**. Add the authorized redirect URI `https://<testing-project-ref>.supabase.co/auth/v1/callback` exactly. This is the Supabase callback registered with Google.
3. In the Testing Supabase dashboard, open Authentication → Providers → Google. Enable Google and enter the client ID and client secret privately. Do not store the secret in the repository or share it in chat.
4. Under Authentication → URL Configuration, add `http://localhost:3000/auth/callback` to Redirect URLs. For local-only testing, ensure the Site URL is appropriate for the Testing project. Keep other required allowlist entries intact. If using a different local port or hostname, add its exact callback separately.
5. Run the app with Testing environment variables and open `http://localhost:3000/sign-in` or `/sign-up`. The application callback is `http://localhost:3000/auth/callback`. Do not use the default production environment for testing.
6. After separate approval for live testing, check new-user onboarding, existing-user sign-in, cancellation, and the Admin MFA gate. Review Supabase Auth logs privately if needed. Existing identity linking is handled by Supabase; do not manually merge accounts based on an unverified email.

For the local server, Node 22 can load the ignored Testing file explicitly. Next.js does not automatically load `.env.testing.local`. First ensure its public URL points to the Testing project and its publishable key belongs to that project. Check the URL without printing secrets with

```powershell
node --env-file=.env.testing.local -e "if (process.env.NEXT_PUBLIC_SUPABASE_URL !== 'https://<testing-project-ref>.supabase.co' || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) process.exit(1); console.log('Testing public configuration present')"
```

If the check succeeds, start with `node --env-file=.env.testing.local node_modules/next/dist/bin/next dev -p 3000`. Existing shell environment variables take precedence over the file. Ensure no production credentials are present in the shell or fallback `.env.local` before starting. Use `localhost` consistently for the OAuth round trip.

Official references

- [Supabase Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- [Google OAuth web server setup](https://developers.google.com/identity/protocols/oauth2/web-server)

## Validation boundary

Phase 17B owner verification passed Google sign-in, Talent onboarding, refresh persistence, role restrictions, logout, repeat Google login and existing Admin password/MFA access. Public Testing Auth settings confirmed Google and email enabled. The exact dashboard allowlist entry was not independently inspected. Cancellation and callback errors are covered by local tests. Identity linking across providers was not independently exercised. No migrations are required.
