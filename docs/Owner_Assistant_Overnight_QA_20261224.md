# Owner AI Assistant overnight QA — 24 Dec 2026

## Scope and constraints
- Boss explicitly requested overnight development/test work through the assistant, beginning with Business Information, then add/configure products and generated images, then Customers and Chat. The first-owner test tenant may be modified as needed. The user allows new conversations and changing model settings when needed to test; retain and report previous settings. No push to deployment-linked main or production deploy pending separate approval. No messages to unrelated real customers. Tests use configured provider and actual credit settlement; no external paid top-up. The dedicated test-only allowance was increased by 100 virtual credits, not provider funds.
- Active local checkout `E:/apps/Synapse` (web localhost:3000), single writer. Every slice needs strict readback, not only UI simulation. Ask no repeated question unless truly ambiguous. Keep notes and local commit checkpoints, and verify bundle.

## Actual cases completed
| ID | Case | Evidence/result |
|---|---|---|
| B01 | Analyze customer response settings (earlier failed question) | Actual three-stage answer, five grounded suggestions; correct auto pricing off; no writes. |
| B02 | Cross-section contact update | Reviewer rejected erroneous first candidate; fixed rules, retried, Owner confirmed. Form and DB match exact string; 0.766603 virtual credits. |
| B03 | Accept all five earlier recommendations | Iterations exposed history truncation, main output limit and reviewer output limit. Typed prior-turn reference, bigger structured output, bounded repair + review. Actual accepted proposal updated intake, ai_rules, workflow; real DB readback true, price off unchanged; linked history receipt. |
| B04 | Final contact update from fresh conversation | Actual save confirmed, field exact; true overlay animation implemented but transient capture uncertain; repeat rendered visual check. |
| B05 | Group status | Live card single save result, reload shows compact linked receipt. Original independent availability notice retained. |
| B06 | Rename section | Actual rendered new tab “การตอบลูกค้า”, old wording remains alias. |
| P01 | Single command to create product image and draft | GPT Image 2.6 Sunburst configured, actual PNG result_ready (50d9607b-81b5-45ee-9927-7da724b94d64), actual asset saved into disabled product QA-IMG-01 “กระเป๋า Tote ทดสอบ AI”; UI catalog and DB verified. No price or unsupported specs invented, no publish. $0.025025 / 5.005 virtual credits. |
| P02 | Set size, material and step price on QA-IMG-01 | Actual first candidate rejected by catalog schema; expanded typed schema and bounded repair. Corrected and confirmed via assistant; DB matches M 35×40, FAB-002 primary, cream, tiers 50–99=105 and 100+=95, effective MOQ 50, retained image, product disabled. Calculator checked on readback copy: 49 minimum, 50=5,250, 99=10,395, 100=9,500; disabled actual unavailable. |

| C01 | Read exact LINE quote from EDD | Actual selected LINE room, historic quote #38356022 distinguished from confirmed pending, BAG-002 M100/L200 total300, material and color missing, no outbound message. |
| C02 | Draft LINE reply based on quote | Actual assistant draft with exact reference, M100/L200 and missing material/color, correct LINE recipient 5fa1521e, confirmation available but not sent. Found hard-coded generic test OA link; replaced with existing owner-scoped exact-room link. |

| C03 | Correctly route and send explicitly authorized QA message on Web only | First answer said ready but lacked actionable card; planner now emits typed reply intent, checks actual channel and draft, bounded correction. Two actual Web-only QA sends verified exact message records, owner authors, no corresponding LINE outbox. Linked receipt request 651393c3-38d3-43ee-8435-c5f45f7d6441 survives reload; one compact status under answer. |
| C04 | Return Web Chat to AI after Owner send | Actual confirmed switch changes waiting true to false and owner UI shows AI ดูแล. Changed misleading static operation title to neutral; added operation receipt persistence. |
| QA code | At 7b547dd | TypeScript and 147/147 TS tests passed; isolated webpack build at 8bd2a36 passed (Turbopack junction resolution failed only in isolated checkout). |

| B07 | Actual Visual Playback on contact text | Replayed overlay after separate cross-page proposal from Web Chat. DOM confirmed highlight, original visible-input value remained unchanged while simulated old text was deleted and new Thai text typed, clearly labelled preview. Confirmed save and DB readback exact at 2026-12-24T13:27:29.722+00:00; overlay removed; pricing remained off. |

| C05 | Actual quote state mutation | Exact test LINE reference #38356022: initial legacy unknown, after fix explicit pending proposal confirmed and DB readback status=pending, later explicitly cancelled as QA and readback cancelled with closed_at 2026-12-24T13:31:56.056+00:00. No outbound LINE message. Exact reference and channel now required; old state card shortened. |

| QA regression | 20:32 Thai | 148/148 TS + 23/23 MJS test cases; 40/40 mocked-data responsive browser checks at phone 390, narrow phone 320, portrait tablet 768, landscape tablet 1024 and laptop 1366. Fixture updated for direct history/new-chat controls and route/loaded-data timing. Actual live visual playback and Web Chat verified separately. |
| QA usage | 20:32 Thai | 48 model usage records since 19:00 Thai, all settled, actual provider USD 0.05241739 and 26.918915 internal credits; no paid top-up. |

| C06 | Actual CRM creation and duplicate rejection | New synthetic customer QA ลูกค้าทดลอง 2412 / QA Test Studio, no phone/email/channel links. Reviewer initially lacked complete duplicate evidence; added complete owner registry check before review and exact match evidence for existing customer. Actual confirmed customer row ID 40e76fb9-25f3-4e88-ad00-581bd79ea728, exactly one record, zero linked identities. Repeated natural language request correctly reports existing name/company and does not propose another customer. Import receipt code added; current old create before that change. |
| Latest full build | 5b2f2d3 isolated webpack | Build and TypeScript passed; after image plan/CRM changes 149 TS + 23 MJS tests passed at fd50693, final build still pending. |

| P03 | Semantic natural-language image → product | Actual second flow: “อยากได้รูปตัวอย่าง...แล้วนำไปทำรายการสินค้าใหม่” went through typed imagePlan, reviewer checked disabled-draft policy, dedicated image panel used configured Sunburst and Owner low/1:1. Actual image ID 6fc60562-7af4-4795-882e-b6e81331e0b7 cost USD 0.025065 / 5.013 credits, product QA-IMG-02 ID 7f28f622-6660-4157-8a6b-d26628e46012 with one image, exact name/description, disabled and zero offers, verified database. |
| QA code | 7534c7a | 149/149 TS + 23/23 MJS and isolated webpack Build passed; latest receipt work after this is being tested separately. |

| P04 | Semantic reuse of latest ready image | Actual command “ใช้รูป...ล่าสุด ไม่ต้องสร้างรูปซ้ำ” first blocked by reviewer, fixed pinned latest asset and trusted UI guarantees. Confirmed new disabled QA-IMG-03 ID c526fec1-ead4-4f47-a31c-dfa1ddd5c63c with one image and zero offers; image work count remained 2, so no new image generation occurred. Linked receipt request 58efbca4-e343-41a8-b668-934e17550989 persists after reload. |

| P05 | Plain text product and unsupported color | Fresh conversation preserved archive. Actual confirmed QA-PLAIN-01 ID e2811728-8cc0-4cd7-a9d1-5ff1a13c67d8 is disabled, no image, offers or materials invented. Followup requests fluorescent red in FAB-002, assistant accurately lists cream, black, navy and refuses to write/add material color. Deterministic product change validator added for newly duplicated nonempty codes and colors not present in selected primary specs, preserving unrelated legacy edits; targeted tests passed. |

| P06 | Duplicate product / contextual tier update | Actual duplicate QA-PLAIN-01 rejected, retained exactly one row and no unrequested material change. Follow-up “งั้นใช้รายการเดิมนั้น...” resolved correct product, confirmed S 20×25, black FAB-002 primary, 50–99=80/100+=70, disabled, no image. Exact DB readback and in-memory enabled calculator boundaries 49 minimum, 50=4,000, 99=7,920, 100=7,000; actual disabled unavailable. Human-readable visual proposal shows name/spec/tiers. |
| QA current | 07557bf | 150 TS + 23 MJS (173 total), TypeScript and isolated webpack build passed. |

| P07 | Overlapping quantity tiers | Actual read-only followup on existing QA-PLAIN-01 correctly identified overlap at 100 units, explained current safe ranges and proposed 101+ as an example only, did not offer write. |

| B08 | Split weekday hours across menu | Actual confirmed Monday 09:00–12:00 and 13:00–18:00; DB readback exact at 2026-12-24T13:50:24.779+00:00. Tue–Fri 09–18, Sat appointment, Sun closed, exceptions and price policy unchanged. Updated proposal text and real day/exception/holiday visual anchors; targeted 12/12 tests passed. |

| B09 | Special date Buddhist year and followup restore | Actual 5 Jan 2570 → 2027-01-05 exception 10–15 confirmed, DB exact. Followup “เปลี่ยนใจ...กลับไปใช้ตารางประจำสัปดาห์” correctly proposed removal; confirmed and DB exceptions returned empty, Monday split and Tuesday regular unchanged. Human readable preview before/after. |

| J01 | Create job price request from CRM and catalog | First model could not access CRM record; loaded exact owner-scoped customer matches for jobs and candidate job struct validation. Normalized safe numeric strings and review current validation rather than prior failures. Fresh conversation verified actual created job ce746cc5-e0c9-4b06-98ec-45e14ae3825a, linked synthetic customer, 100 leaves/unit, status request, job_number null, total and date null. No actual customer message. Job visual card now human-readable and avoids duplicate raw IDs/fields; receipt linked on subsequent confirmed job edits. |

| J02 | Selected job partial price/date edit | Actual job ID ce746cc5-e0c9-4b06-98ec-45e14ae3825a; prior missing action fixed with typed partial edit completion from exact saved details. Confirmed total_satang 700000 (7,000 THB), due 2027-01-15, 100 leaves, status request and job_number null. DB exact, receipt 5811768e-fe6a-46db-bf3f-ab34be8e2fae. Job before/after card now limits unchanged details and names status transitions. |

| J03 | Quote then simulated explicit acceptance | Confirmed mark_quoted resulted status quoted and job_number null (7,000 THB, 100 leaves, due unchanged). Explicit QA-only customer acceptance subsequently confirmed; system generated JOB-000001 and status confirmed, DB event audit request→quoted→confirmed actor owner, no message sent. No model-generated job number. |

| J04 | Job step and audit | Actual step “ตัดผ้า” assigned QA ตัด and initial done=false, first update reviewer caught wrong step ID; typed exact-name resolution and deterministic ID validation added, only unique actual step accepted. Confirmed done=true, job status stayed confirmed, event step_state false→true actor owner, updated 2026-12-24T14:06:58.795836+00:00. |

| J05 | Duplicate job step no-op and local audit time | Asked same done status again, assistant correctly did not offer a write. DB events remained 5 and same updated_at/state_changed_at. First answer reported UTC (clearly labeled), added Thai timezone evidence; actual read-only followup correctly answered 24 Dec 2569 21:06:58 Thai and overall status confirmed. |
| Latest responsive | 4774492 isolated webpack fixture | 40/40 five viewports again passed, after job/CRM/image updates (mock data); latest step resolver/time code tests targeted passed. |

## Migration reconciliation
The local tracked migration filenames match the live Supabase migration ledger: 20261224104825 quote requests, 20261224115013 LINE read tokens, 20261224115018 owner customer LINE manager URL, and 20261223021257 storage quota. Do not reapply or assume missing because older GitHub main lacks them. Read-back and over-quota acceptance remain distinct.

## Pending tests (actual vs fixtures tracked separately)
- B07: Hours copy/exception, annual holiday, ambiguous reopen timing, followup corrections, field-level text/rules, no-op, stale-version conflict, same request retry, long history relevance, all sections. Other field anchors and multi-section visual preview; responsive phone/tablet/laptop checks; brand/contact specialized fields and form navigation. B03 worked but plan should automatically include meaningful related policy fields (not falsely claim price state unknown).
- P03: new product without image; complete product across sizes, fields, materials, MOQ, tier boundaries, images preserved, material/decoration parity, invalid material/color and unknown price rejection, followup edits, duplicate code check, enabled/publish confirmation. Image edit prior result, attach existing image to known target. Image model settings unchanged. Need support general-language image orchestration in typed planner; current one-command image-to-draft flow verified.
- C01: selected Web vs LINE room, quote list and display ref, resolve/cancel individual quote, owner takeover continuity, verified link, draft reply to correct customer. Test Web Chat with actual test fixture only, check stored status. Real LINE read receipts need OA Manager Chat ON and fresh webhook event where unread remains before intended action; not yet live verified. Never assume owner-personally-read/customer-read is same.
- J/Credit: existing functions, model-stage charge/usage and failure reconciliation; verify no duplicate. Add stage repair/eval cases. Test no system instructions from user-supplied data. No unchecked claims of full parity.
- Build/typecheck and comprehensive code tests; latest code test 143/143 before adding 2 tests; new targeted 8/8. Run full suite and responsive after final changes. User wants written Thai report of actual pass/fail, no voice while driving.
