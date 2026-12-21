# External work handoff

## Coordination rules

- Cloud Codex owns repository files, code, migrations, commits, and verification through available service tools.
- An external AI such as Codex Desktop, Hermes, or Zcode handles only settings or screen work Cloud cannot access. It must not edit or commit this repository.
- Keep one active handoff task here with its target, permitted scope, checks, and return report. Never store secrets in this file.
- The external AI reports its result or blocker to the Owner. The Owner relays that short report to Cloud Codex.
- Cloud Codex verifies the result when possible, removes completed task details, and reports completion. If a verification tool is unavailable, record the user-reported status and the specific remaining check only.
- Preserve these rules while clearing completed task details so the file stays concise.

## Active task

**Status:** The web preview cannot be opened because this task's Cloud environment has no HTTP preview port configured.

**Task:** In the Codex Cloud environment editor for the Synapse project, add port `3000` under **HTTP Previews**, then choose **Apply to this chat**. Do not change source code or any other environment settings.

**Return report:** Tell the Owner whether the port was added and applied. If the editor shows a preview URL, report that URL. Do not claim the app is running; Cloud Codex will start and check the app after the environment change.

**Later check:** After the preview is available, Cloud Codex will test sign-in for the Owner and Super Admin. Google OAuth settings are reported complete by the Owner. Do not repeat or alter that setup.
