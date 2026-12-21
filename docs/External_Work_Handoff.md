# External work handoff

## Coordination rules

- Cloud Codex owns repository files, code, migrations, commits, and verification through available service tools.
- An external AI such as Codex Desktop, Hermes, or Zcode handles only settings or screen work Cloud cannot access. It must not edit or commit this repository.
- Keep one active handoff task here with its target, permitted scope, checks, and return report. Never store secrets in this file.
- The external AI reports its result or blocker to the Owner. The Owner relays that short report to Cloud Codex.
- Cloud Codex verifies the result when possible, removes completed task details, and reports completion. If a verification tool is unavailable, record the user-reported status and the specific remaining check only.
- Preserve these rules while clearing completed task details so the file stays concise.

## Active task

**Status:** Google OAuth settings are reported complete by the Owner. End-to-end sign-in is not yet verified.

**Remaining check:** Verify Google sign-in for the Owner and Super Admin through the app when a reachable preview is available. Confirm each account reaches its own protected area and an unapproved account is rejected.

**Current blocker:** Cloud browser control fails with `the gaas-browser node_repl sandbox cannot be disabled`, and Cloud network requests to the Supabase Auth settings endpoint are rejected. The Supabase connector can inspect the project and database but cannot read Auth provider settings. Do not ask the Owner to repeat the completed OAuth setup.

**Return report:** Record whether both authorized accounts sign in to their intended area, whether other accounts are denied, and any non-secret error or remaining blocker. Never include OAuth secrets.
