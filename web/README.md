# Synapse web app

The app currently contains the first-owner Google sign-in flow and an owner-only placeholder page.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set the Supabase project URL and publishable key, then set `FIRST_OWNER_EMAIL` to the email of the Google account used for the first-owner workspace.
3. In Supabase Auth, enable Google and add this app's `/auth/callback` URL to the allowed redirect URLs. Configure the Google OAuth client and secret in Supabase Auth; do not put the Google client secret in this app's public environment variables.
4. Start the app with `npm run dev`.

The Google sign-in button remains disabled until all three environment variables are set. The callback rejects any authenticated email that does not match `FIRST_OWNER_EMAIL`. General-owner signup is not part of this first development slice.

Only the Supabase URL and publishable key are public. Never add a Supabase secret/service-role key to `NEXT_PUBLIC_*` variables or commit secret values.
