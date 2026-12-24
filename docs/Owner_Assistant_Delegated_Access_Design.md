# Owner assistant access — UX prototype and implementation specification

**Status:** isolated local-only prototype based on release 637d7b8. No real invitation, token, account, membership, database migration, role change, production auth, communication or deployment. The Job staff directory remains the original operational view. The prototype has no API calls, writes or persistent storage.

## One menu, two tabs

Owner > พนักงานและสิทธิ์:

1. **ทีมผู้รับผิดชอบงาน** — existing staff directory. The directory describes people/teams assigned to Job workflows; it is not authentication and creates no login rights. No existing job staff records are rewritten.
2. **ผู้ช่วย Owner** — separate register of delegated user identities. Create draft invitation: display name, invitee verified email, expiry (24h default, 3d, 7d), permission selection, review. All grants start off. The prototype deliberately disables production link generation/copy and actual state changes. The three sample identities use example.invalid and are explicitly synthetic.

Desktop/tablet uses a compact permission matrix implemented as cards; narrow mobile stacks cards without sideways scrolling. Labels show concrete actions, not just role names. Status register is filterable and displays detail for Pending, Active, and Revoked; actual production should additionally display expired invitations and last activity. Existing Job staff tab stays selected by default and retains its unsaved form safeguards; access tab is disabled while that form is open.

## Suggested least-privilege policy

| Menu | View | View + edit | Still Owner-only unless separately designed and approved |
|---|---|---|---|
| Business profile | View business form data | Edit ordinary profile, hours and guidance | Billing, integration secrets, credentials, business ownership |
| Products/materials | View public-facing items and selling price | Add/edit items, specs, stock information | Internal cost/profit; price changes may require separate approval; deletion/publish |
| Catalog | View current catalog | Edit draft content and photos | Publish/unpublish public catalog |
| Customers and Chat | View assigned customer/rooms or owner-approved scope | Update permitted CRM fields, prepare draft reply | Sending external messages, channel linking, bulk export, access tokens |
| Jobs | View scoped jobs, workflow, quantity | Create/edit permitted job details and workflow | Payment verification, refunds, financial adjustment, unrestricted financial read |
| Staff/permissions | Not delegated | Not delegated | Invite, revoke, modify grants, owner/staff membership |
| AI Credit | Not delegated | Not delegated | Top-up, limits, provider/model config, credit ledger access |

Every scope must map to **allowlisted action IDs** on each route; the matrix labels are only UI grouping and do not imply entire API access. A write implies corresponding read, not additional permission. Deny by default and fail closed for new/unmapped actions. Separate sensitivity controls from ordinary menu levels: a future independent internal_cost_read grant (default false; explicit Owner review/confirmation, no edit or export implied) is distinct from catalog read/edit. Currently internal cost remains Owner-only and the prototype shows the independent permission as unavailable. Every grant mutation and other sensitive action must have explicit approval, current-version check and actor audit.  no entitlement inference from hiding UI. Customer personal data access should be conservative and optionally scoped to assigned rooms; attachments, exports and media inherit the underlying resource permission. Cost-sensitive AI calls need an individual delegated action and owner-approved spending limit before enabling; don't indirectly expose Owner context or debit credits from unrestricted tools.

## Current authentication gap and safe rollout

Today staff page and staff API are gated by getTestOwner(), which requires the signed-in user to match both the configured SUPER_ADMIN_EMAIL and SYNAPSE_LINE_TEST_OWNER_ID. Many existing routes use the same gate. This is a test owner pilot, not a general multitenant membership system. Simply extending this predicate to check that someone is a staff member would grant too much access: the downstream routes commonly use the returned owner ID and server privileges. Some model and generic confirmed operation endpoints can act across menus. **Do not weaken this gate to ship delegation.** Audit every page, API, server action, model/tool, webhook, storage route and realtime subscription before enabling delegated users.

Introduce server-only context {tenantOwnerId, actorUserId, actorMembershipId, membershipVersion, grants}; derive from verified Supabase Auth user and database membership, never a supplied owner/user ID or email claim alone. Nonmember/anonymous -> 403/redirect. Existing owner guard remains for Owner-only endpoints. Include guards at every server action; membership checked at read/confirm/write, not merely at initial page load. Navigation hides forbidden pages but direct URLs/API calls must also fail. Tenant/resource IDs must be looked up with tenantOwnerId; actorUserId is saved in audit.

Recommended dedicated owner memberships and invitations (not owner-staff records):
- membership ID, owner ID, verified auth user ID, scoped permissions, active/revoked state, version, created/accepted/revoked time, invited/revoked by, actor display label. Unique owner+user. Membership may optionally link to a Job staff record, never infer rights or identities from a team name.
- invite ID, owner ID, normalized intended verified email, grant snapshot and version, high-entropy single-use random token **digest only**, expiration, consumed/revoked timestamp, actor. Atomic acceptance must require exact verified email, non-expired and not revoked/consumed; simultaneous redemption yields only one membership. No plaintext token in logs, telemetry, URLs in history, analytics, or AI chat. Raw bearer token displayed only once to Owner, preferably via authenticated copy action; invitee exchange via HTTPS and remove token URL after redemption. Never put token in QR or auto-send externally without authorization.
- audit event includes owner, actor, affected member/invite, action, timestamp, previous/new declared grants, outcome, trace ID. Owner sees access and revocation history. Revocation shuts off next authorized request (no stale cached grant); revoke active sessions/credentials where applicable. Update uses expected membership version; changed permissions invalidate pending operations and invitation tokens are rotated/revoked with explicit Owner confirmation.
- RLS and grants isolate owners; service role only as needed, strict owner+actor checks. Use transactional SQL for redemption, revoke and grants; owner-only RPC scope, default deny, no public grants. No direct client writes to authorization tables. Rate-limit create/accept attempts; CSRF same-origin for state writes; verified TLS redirect allowlist.

## Actual invitation and acceptance UX (future authorized backend)

1. Owner creates draft privately. Default none; check grants menu-by-menu. The review displays recipient, scope summary, grant expiry, and sensitive exclusions. No real action before confirmation.
2. Owner explicitly confirms create; server creates one invitation atomically and returns a one-time link to Owner. The user may copy and send; no auto-email, LINE, or other transmission. Owner may cancel before acceptance or rotate a link. A pending invitation shows expiry, not a reusable token or user session.
3. Invited person opens the link and signs in/creates own account using verified email. Show organization and exact privileges before accepting. Transaction binds membership to auth user; rejects wrong account, expired, revoked, reuse, or cross-tenant token. Never change the actual Owner auth role or give staff the Owner account. Login methods and redirect URLs must be explicitly approved and reviewed.
4. Staff workspace opens only permitted menus. Staff cannot act through hidden APIs, AI assistants, delegated invite creation, role changes, financial functions, or external sending unless explicitly authorized in a later release.
5. Owner may narrow/expand permitted scopes through confirmation or revoke immediately with confirmation. Effective access changes on the next request; existing job history is preserved and records still identify actual actor. Revoked user can be invited again by a new deliberate invite; don't reactivate stale token.

## AI and audit integration before release

Owner AI Assistant may list memberships and prepare non-executable invitation/permission drafts but cannot issue links, return tokens, change access, or bypass human confirmation. Begin with Owner UI-only operations for all authorization mutations; add assistant planning only after dedicated threat-model and acceptance. Every delegated AI read must use a per-actor filtered context and action/tool allowlist. Confirmation re-checks current grants and object version; never use a service-role operation to evade denied route. Do not seed a real staff account or grant for testing until the user approves the separate sandbox plan.

## Acceptance gate

- Unit tests: default deny, each permission level, owner-only matrix, unknown/new action denied, grant-version CAS, email canonicalization, token digest and expiry, one-use redemption, concurrent acceptance, revoke/rotate, abuse/rate limit, owner isolation.
- Integration with dedicated sandbox: actor from verified auth, cross-owner tampered IDs, direct API/URL forbidden at each read/write, unauthorized export and storage, wrong email link redemption, owner revokes while staff has a pending confirmation, duplicate member, disabled/revoked access, actual actor audit; check no unintended credits, external messages, payment, or published data. Include AI prompt injection and mixed-context examples that request forbidden data or action and validate tool-level refusal. Re-run old Job staff functionality.
- Browser: mobile/tablet/laptop and PWA navigation, draft/confirm/revoke behavior, pending/active/revoked/expired status readback, user sees only authorized pages, no stale grant after refresh, keyboard and narrow layout. Actual sandbox invitation/access acceptance requires explicit approval and separate test accounts; do not use current production clients for these checks.
- Migration, deployment and live invite are separate actions after code review, isolated QA and Owner approval. Never deploy a partially enabled authorization system or claim end-to-end permission parity from prototype tests.


## Prototype QA result (isolated browser, no credentials)

- Next route type generation and TypeScript passed.
- 5/5 responsive viewport cases passed: 390×844, 768×1024, 1366×900, 320×640, 1024×768. Real component and PWA routing with mock API; old Job staff edit preview and confirmed single mock write, exact reload, new tab grant levels, draft verification, disabled copy/create, status details, no horizontal overflow. No invitation/access/membership requests occurred. No production services were contacted by the prototype.
- Screenshots and result JSON: [desktop top](staff-access-preview/1366x900-access-top.png), [desktop draft](staff-access-preview/1366x900-invite-preview.png), [desktop status](staff-access-preview/1366x900-access-roster.png), [phone top](staff-access-preview/390x844-access-top.png), [phone draft](staff-access-preview/390x844-invite-preview.png), [results](staff-access-preview/results.json).
- This is UI/design acceptance only; real access security has not been implemented or tested.
