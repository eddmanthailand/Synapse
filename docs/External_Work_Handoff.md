# External work handoff

## Coordination rules

- Cloud Codex owns repository files, code, migrations, commits, and verification through available service tools.
- An external AI such as Codex Desktop, Hermes, or Zcode handles only settings or screen work Cloud cannot access. It must not edit or commit this repository.
- Keep one active handoff task here with its target, permitted scope, checks, and return report. Never store secrets in this file.
- The external AI reports its result or blocker to the Owner. The Owner relays that short report to Cloud Codex.
- Cloud Codex verifies the result when possible, removes completed task details, and reports completion. If a verification tool is unavailable, record the user-reported status and the specific remaining check only.
- Preserve these rules while clearing completed task details so the file stays concise.

## Active task

**Status:** Google OAuth and the preview callback URL are reported configured by the Owner. The Owner has not yet retried sign-in after the callback was added.

**Remaining check:** Retry Google sign-in for Owner and Super Admin through the preview. Confirm each account reaches its intended protected area and an unapproved account is rejected. Do not repeat or alter the reported OAuth setup unless a concrete error requires it.
