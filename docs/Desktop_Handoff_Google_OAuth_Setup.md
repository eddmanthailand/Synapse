# Codex Desktop handoff: Google OAuth for Synapse

## Coordination process

- Cloud Codex owns repository files, code, migrations, and commits. Codex Desktop handles only browser-based provider settings that Cloud cannot reach.
- This file keeps one active settings task at a time. It contains the target, allowed scope, required checks, and return report. Never put secrets here.
- Codex Desktop reads the active task, performs only the listed settings, and tells the Owner the outcome or blocker in a short report. It does not edit or commit repository files.
- The Owner relays that report to Cloud Codex. Cloud Codex verifies the result through available service tools, then removes the completed task details from this file and reports completion. If blocked, keep only the remaining action and blocker here.
- Keep these coordination rules. Remove completed task-specific instructions so the file stays clear for the next handoff.

## Active task

**Status:** Waiting for Codex Desktop to configure Google OAuth and return the non-secret verification results below.

## Objective

Use the connected browser on the server to configure Google sign-in for the existing Synapse Supabase project. This is a settings-only task. Do not edit application code, database schema, migrations, or unrelated settings.

## Accounts and project

- Supabase project: `Synapse`
- Supabase project ref: `cjjudxeubfhfcslzavds`
- Google Cloud project currently seen in the browser: `production-flow-saas`
- First Owner account: `eddnarakteesood@gmail.com`
- Super Admin account: `cmidcoteam@gmail.com`

First verify that the selected Google Cloud project is intended for Synapse. If this is unclear or the Google Cloud account/project is not accessible, stop and report the blocker. Do not create credentials in a different project by assumption.

## Allowed settings work

1. In Supabase Auth provider settings for the Synapse project, identify the exact Google callback URI shown by Supabase. It is expected to be `https://cjjudxeubfhfcslzavds.supabase.co/auth/v1/callback`; confirm it on screen.
2. In the intended Google Cloud project, review the OAuth consent screen. Keep it in Testing for private development and add the two listed accounts as test users if required. Do not publish it for general use.
3. Create or reuse a Google OAuth Web application client for Synapse. Add `http://localhost:3000` as the development JavaScript origin and the exact Supabase callback URI as the authorized redirect URI. Do not invent additional origins. Add `https://synapsecore.work` only if it is already an intended active app origin and the console accepts it.
4. Enter the Google Client ID and Client Secret directly into the Synapse Supabase Google provider settings, enable the provider, and save.
5. Add `http://localhost:3000/auth/callback` to Supabase Auth's redirect URL allowlist. The app's Owner and Super Admin sign-ins both return through this path; the Super Admin callback includes the `as=admin` query parameter.
6. Check that the saved provider is enabled and the redirect allowlist includes the local callback.

## Security and scope

- Never place the Client Secret in this repository, a handoff file, terminal output, screenshot, or chat.
- Do not change Google Cloud billing, create unrelated APIs, publish the consent screen, invite other users, or change Supabase project/database settings beyond the Google provider and redirect allowlist described above.
- Do not change code or environment files. The Cloud checkout remains the source of truth for code and commits.
- Do not attempt an end-to-end login until the Cloud app has a reachable local preview and the current environment variables are present.

## Return report

Report only non-secret results:

- Which Google Cloud project was used and whether its suitability was clear.
- Whether the OAuth consent screen remains in Testing and both listed accounts are test users.
- Whether the Google provider was enabled in Supabase.
- The confirmed callback URI and redirect allowlist entry.
- Any blocker or error, with secrets and screenshots redacted.

