# Project instructions

## Codex model recommendations

- Use GPT-6 Luna as the user's default Codex model, as reported by the user.
- For each task, assess whether the current model is suitable for its complexity and risk, preferring the lowest-cost model that is sufficient.
- If another model would materially improve the result, explain why and recommend a model tier before starting the dependent work. The user changes the model; do not claim to switch it yourself.
- Do not claim access to the active model selector or current model pricing unless those details are explicitly available.

## Solo development workflow

- Work in this repository's single checkout on the `main` branch. Do not create feature branches or additional Git worktrees.
- Work on one vertical slice at a time and commit coherent progress on `main`.
- Finish work sessions with no uncommitted changes. If interrupted mid-task, commit a checkpoint and record the next steps.
- Track Supabase schema changes as repository migrations.
- A commit is a development checkpoint; it does not mean the app is open to general owners. Keep general signup closed until the first-owner end-to-end flow is ready.
- For authorized Cloudflare releases, a missing CLI API token is not by itself a stop condition. Check the available signed-in Cloudflare Dashboard and use computer control or the configured Git integration to deploy the exact reviewed commit, then verify the new build is Ready, active traffic is assigned, and the changed production route loads. Never ask for or expose API tokens in chat. Ask the owner for an action only after the available authorized deployment paths are exhausted or a real provider gate requires their input.

## First-owner production testing

- During development, the user is the first owner, using their separately controlled Google account and dedicated tenant against the Supabase production project.
- The user accepts that data in their own tenant may be modified or deleted during development. Maintain tenant isolation, RLS, and server-side secret handling.
- Test real LINE OA inbound webhooks and outbound replies/push messages using the user's own LINE OA. These may reach real recipients and consume real quota or incur charges. Test Thunder and other integrations against the user's accounts as specified in the project plan.

## Proactive execution and escalation

- Treat the user's stated project goal and previously approved scope as continuing authorization across sessions. Break the roadmap into small phases and vertical slices, identify the next useful slice, and proceed without requesting routine step-by-step approval.
- Continue to the next independent slice after completing a milestone when requirements and access are clear. Keep the plan/status current and report meaningful progress and completed changes.
- Diagnose and fix directly any in-scope defect, regression, or implementation issue discovered while working. Preserve unrelated user changes and keep the single-checkout/`main` workflow.
- Choose reversible, low-risk implementation details independently and document material assumptions. Ask the user only when a missing decision materially affects product behavior, architecture, security, data handling, or cost; required credentials/access are unavailable; scope would expand; or an action is irreversible or has external effects beyond the user's explicit authorization.
- Honor existing authorization for end-to-end testing with the user's own production tenant and LINE OA, including real outbound messages and their expected quota/cost effects. Keep that authorization limited to the user's accounts and the project's tests; do not infer permission for unrelated recipients, accounts, purchases, or external communications.
- If blocked, explain the concrete blocker and ask only for the information or access needed; continue any independent in-scope work. Stop when the planned goal is complete or progress depends on a decision/access that only the user can provide.
- At each completed slice, review the result, update the project plan/status, commit on `main`, and leave the working tree clean. Do not add or run tests unless the user asks.

## Coordination with other AI tools

- Cloud and Codex Desktop may both edit and commit project code, one environment at a time. Before starting, fetch and reconcile the selected checkout with the shared Git branch; after finishing, push the reviewed in-scope work so the other environment can continue. Preserve unrelated changes and do not run concurrent writers.
- When blocked by Cloud capabilities such as browser control, network policy, or access to a service dashboard, continue any independent Cloud work and prepare a copyable, tightly scoped prompt for the user's chosen AI. Include the exact goal, target account/project, permitted settings, steps to verify completion, and the non-secret result the user should bring back.
- Keep delegated work within the specific settings task. Do not ask the other AI to change code, run database migrations, or alter unrelated configuration unless the user separately authorizes that work.
- Secrets must be entered directly in the target provider's dashboard or approved vault. Never put secret values into the delegation prompt or ask the user to paste them back into chat. Ask for a masked status or redacted screenshot instead.
- For DNS, production data, charges, destructive changes, or other consequential settings, state the expected effect and stop for the required user decision before the delegated AI applies the change.
- After the user reports completion, verify the result independently through available Cloud connectors or read-only checks where possible, then update the project plan and continue. If Cloud cannot verify it, say which part remains unverified.

## Owner Assistant capability parity (Owner decision, 2026-12-23)

- Every new or changed Owner workflow must ship with companion capability metadata, permitted inputs, route or server handler, and tests in the same change. Use the shared capability registry for navigation and assistant tools; do not hard-code a second divergent list in prompts.
- If the user may do an operation in a form, the Owner assistant must be able to find it, navigate to its page with validated filters, or propose and execute the same authorized operation after confirmation. Use identical tenant permissions and validators on both paths, including mobile where possible. Do not advertise disabled or incomplete routes.
- Test actual result counts, before/after confirmation, stale updates, owner isolation, duplicate prevention and refresh. Do not confuse AI Admin/customer-facing permissions with Owner assistant permissions. New capability may be marked pending until both paths are complete; do not claim parity before verification.
- Owner decision (24 Dec 2026): target complete parity for every enabled Owner control and editable field, including on/off toggles and structured settings. Treat a new control without a companion assistant command, shared validation/authorization and acceptance case as unfinished. Prefer a single typed field/action registry and deterministic commands for clear binary intents; model suggestions still require the same confirmation for consequential writes, with explicit before/after and version guard. Keep the current checklist honest about older incomplete capabilities and any physical-device or provider-only operation; never advertise a broad capability merely because it can navigate to a menu.

## Responsive UI acceptance standard (Owner decision, 2026-12-23)
- Every UI change must be checked on all three representative viewports: phone **390 × 844**, tablet **768 × 1024**, laptop **1366 × 900** CSS pixels. Also check tablet landscape 1024 × 768 and narrow phone 320 px when changing navigation, forms or composers.
- Test the actual changed route/component, including its empty, loaded and action states using local fixtures or authorized test tenant data. Visually inspect screenshots, assert no page-wide horizontal overflow or obscured controls, verify readable wrapping, scroll/sticky regions, accessible touch targets, keyboard and menu dismissal, and run the affected click/save/send flow through the existing shared handlers. Preserve permissions, confirmation, and data; never send a real customer message or change live business data just to test layout.
- Keep primary task/compose controls visible, group secondary controls into compact menus; use equivalent navigation from the same menu registry (mobile/tablet compact list, laptop existing sidebar). Do not hide important status, errors or confirmations.
- Run typecheck/build and relevant automated regression tests. Record viewport sizes, screenshots (local test artifacts), actual successes and failures separately from static/source checks. Do not label visual acceptance complete, or publish an unverified UI release, until the three viewport checks pass; if browser access is blocked, record the blocker and leave a tested/committed checkpoint for the next available browser. Temporary test-only routes must be removed before production build.
- On phone verify keyboard does not obscure +/send; Thai IME composition doesn't submit prematurely. On tablet verify rotation preserves draft, and file-picker fallback; on laptop verify sidebar, keyboard and drag/drop. Distinguish browser-emulated interaction from physical touch/keyboard or real model/API tests.
