# Synapse web app

The app currently contains the first-owner Google sign-in flow and an owner-only placeholder page.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set the Supabase project URL and publishable key, then set `FIRST_OWNER_EMAIL` to the email of the Google account used for the first-owner workspace.
3. In Supabase Auth, enable Google and add this app's `/auth/callback` URL to the allowed redirect URLs. Configure the Google OAuth client and secret in Supabase Auth; do not put the Google client secret in this app's public environment variables.
4. Start the app with `npm run dev`.

The Google sign-in button remains disabled until all three environment variables are set. The callback rejects any authenticated email that does not match `FIRST_OWNER_EMAIL`. General-owner signup is not part of this first development slice.

## OpenRouter for the Super Admin assistant

The Super Admin Connections page verifies `OPENROUTER_API_KEY` against OpenRouter and `THUNDER_API_KEY` against Thunder from the server, then shows online, invalid, restricted, unavailable, or not-configured status without exposing either value. Both are Cloudflare Worker secrets for `synapse`; do not put them in `.env.example`, a `NEXT_PUBLIC_*` variable, or the browser. The status checks do not invoke AI, verify a payment slip, or create a QR/payment.

Only the Supabase URL and publishable key are public. Never add a Supabase secret/service-role key to `NEXT_PUBLIC_*` variables or commit secret values.
