# Responsive UI standard

Owner decision 23 Dec 2026: inspect all UI changes at phone, tablet, laptop sizes before acceptance.

| View | CSS viewport | Behavior |
|---|---|---|
| Phone | 390 × 844 (also 320 × 640 for narrow fit) | Compact menu button, readable full-width forms, conversation primary, no page-wide overflow |
| Tablet portrait | 768 × 1024 | Same compact menu where workspace is narrow, usable touch controls and form widths |
| Laptop | 1366 × 900 | Original collapsible sidebar, use width efficiently |
| Tablet landscape (navigation changes) | 1024 × 768 | Verify sidebar and all content still fit |

Acceptance: test actual component/route at these sizes; capture screenshots, check overflow, test menus open/close + Escape/backdrop, form selector preserves save, chat plus menu, attachment picker, message send with fixture responses, and desktop sidebar collapse. Use fictitious local fixtures, not real customers. Confirm core UI state and server-side tests separately.

Local runner: from `web`, install Playwright in a development environment (pinned runner version used during development: `npm install --no-save --package-lock=false playwright@1.62.1`; then `npx playwright install chromium`). Run `node scripts/test-responsive-ui.mjs`. Optional `CHROMIUM_EXECUTABLE_PATH` for a preinstalled browser. Screenshot output uses an OS temp directory, and the test-only route is generated for the local dev server and deleted in finally. Do not publish any fixture route. No production credentials or model calls are required.

## Current change
- Owner assistant clean composer: + for attach/file, image creation, select customer and check gaps; mic and send remain direct. History/new/install/notifications are in the upper overflow menu.
- Owner + Super Admin share responsive navigation (compact vertical menu under 901px), retain same active routes and laptop sidebar; Owner profile uses section picker instead of a horizontally scrolling strip; remaining storage and AI assistant stay visible.
- Super Admin has the same streamlined text composer. Mobile layouts for business forms, AI Model pricing/details, customers/chat, jobs, and other current workspace pages share a flexible single-column shell; existing adaptive layouts retained.
- React SSR/source checks and build are separate from the mandatory interactive 3-viewport browser checks.

Phone: check software-keyboard viewport keeps +/send reachable; Thai IME composition must not submit, and Shift+Enter inserts a newline. Tablet: rotate while typing and verify draft retains content; verify file-picker fallback. Laptop: verify the sidebar and drag/drop path. Browser emulation gives layout/interaction evidence, not a physical phone keyboard, touch-file gesture, or live model response. Report those separately when unavailable.

## Verified browser acceptance (23 Dec 2026)
AI Server Center Chrome: 60/60 local fixture cases passed across 390 x 844, 768 x 1024, 1366 x 900, 320 x 640 and 1024 x 768. First run 57/60 due to Next development badge intercepting +, corrected by disabling dev indicator only for the UI runner. Reviewed screenshots for compact mobile/tablet menu and composer plus desktop sidebar; simulated attachment/send/history, keyboard composition and rotation passed. Physical touch/software keyboard and live model responses were not tested in the fixture. Generated dev fixture type metadata cleaned before final build. No production data or LINE configuration changed.
