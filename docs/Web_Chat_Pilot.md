# Published catalog Web Chat (draft pilot)

Do not enable until the pilot database schema and verified same-provider LINE Login configuration are applied and the end-to-end login/reply flow is checked. Public catalog retains LINE fallback when unavailable.

## Deployment prerequisites

- Apply reviewed `supabase/drafts/web_chat.sql`, then `owner_customer_registry.sql`, then `web_chat_crm_association.sql` (currently only drafts, not applied).
- Existing first-owner publication and owner AI Admin model/credit rules must be enabled. Existing first-owner Supabase secret and owner ID are required.
- Configure a LINE Login channel in the **same LINE Developers provider** as the corresponding Messaging API channel. Verify actual provider association before setting the flag. Callback: `https://synapse.cmidcoteam.workers.dev/api/catalog/web-chat/callback`.
- Server-only environment variables: `SYNAPSE_WEB_LINE_CHANNEL_ID`, `SYNAPSE_WEB_LINE_CHANNEL_SECRET`, `SYNAPSE_WEB_LINE_PROVIDER_VERIFIED=true`, `SYNAPSE_WEB_CHAT_ENABLED=true`, existing `OPENROUTER_API_KEY`. Deploy initially without enabling the feature.
- No LINE API sends occur from Web Chat. When verified, a LINE Rich Menu URL or first-contact reply can point to `https://synapse.cmidcoteam.workers.dev/catalog/test/make-to-order?chat=1`. Keep existing LINE route until successful deployment; do not advertise nonfunctional links.

## Behavior

- Customers can browse without login, but sending a message requires a verified LINE account in the pilot. Initial quote selection opens Web Chat with the full draft; customers review/send explicitly. Draft is held per tab through OAuth, then cleared after send.
- OAuth code, PKCE, short-lived state cookie and nonce verified by LINE's token endpoint; server verifies issuer/audience/nonce/expiry/subject. A random opaque session token is held in HttpOnly/Secure/SameSite cookie; only its hash is stored, server expiry is 90 days. Logout revokes it. No LINE token stored. Re-login reconnects the same owner-scoped customer UUID. On provider mismatch identity cannot be assumed; flag must not be set.
- Owner opens dedicated Web Chat inbox, can reply and pause/resume AI. Requests for quotes or actual staff are queued for owner review, not priced by AI. Verified LINE identity uses any existing CRM mapping; when no mapping exists it creates a distinct CRM customer unless a same-name offline customer requires manual matching. Conflicting mapped identities remain pending, never merged. Missing CRM association RPC/schema does not prevent verified chat login; association is retried at next verified login.
- AI uses existing public business projection and pricing policy; provider usage must settle via existing credit ledger. No external research/media/fallback calls. Hard limits: 3 customer messages per minute, 150 per owner per 24 hours. DB advisory lock enforces these even if parallel requests arrive. Limits are deliberately conservative test defaults, not a paid-plan policy.
- Messages are stored in DB (not local cache), and only service role can access public chat tables. Private owner endpoint additionally checks the authenticated first-owner ID and email. Expired session retention cleanup, Web Push for customers, app install/PWA, customer attachments and automated LINE Rich Menu configuration are not implemented in this pilot.

## Verification

Run typecheck and unit tests; then with actual pilot env confirm login and consent, quote draft survives OAuth, same customer after browser cache clear and re-login, send/receive and ledger settlement, owner manual reply, AI pause, rate caps, and data isolation. Verify Web Chat remains hidden when disabled or migration missing.

Local test results: all 3 identity/session/message validation tests passed. ESLint passed for new Web Chat components, libraries and API routes. Running local Next dev with no credentials returned HTTP 503 for public Web Chat and 403 for unauthorized owner inbox API (fail-closed). LINE OAuth, model calls and live schema have not been exercised.

CRM association verification: in a disposable test database, verify linked LINE identity gains exactly one web link; repeated login remains idempotent, unmatched identity creates a distinct CRM record, same-name offline record remains unlinked/pending, conflicting identities are not reassigned, and another owner cannot retrieve or attach the identity. The SQL regression fixture is intentionally never run against production. Deep link `/admin/web-chat?customer=<web-customer-uuid>` opens the scoped conversation even beyond the list's initial 200 records.

## 2026-12-23 database and build validation

- Migration `20261223015543_owner_jobs_crm_web_chat_storage_pilot.sql` applied through Supabase to the existing pilot project; ten new tables present.
- Transactional smoke check (rolled back): CRM import and verified identity linkage, duplicate detection, Web Chat acceptance/idempotency, request → quote → numbered job, independent task completion, positive/negative payment entries, quota reserve/reject. No synthetic rows or reservations persisted. Anonymous/authenticated direct RPC writes denied.
- TypeScript and Next build passed; 68 isolated automated assertions/tests passed. Browser end-to-end and live model response not yet verified.
- LINE Login credentials and same-provider identity verification are prerequisites to enable public Web Chat; leave existing LINE fallback in place until then. Do not publish nonfunctional rich-menu links.
- Owner Assistant command/UI parity remains a release gate: file evidence uploads, customer linking, chat control, catalog images/publication and comprehensive live command execution still need additional validation or command coverage. No automatic outbound LINE push based on customer text.

### Customer attachments
Apply `web_chat_attachments.sql` only after Web Chat and the owner storage summary have been configured for bucket `business-sandbox-web-chat-files`. Attach via file picker or drag/drop. Maximum three PDF/PNG/JPEG files; each ≤4 MB, combined ≤6 MB. Service-role-only private storage, owner/customer-scoped access and download, no public/signed URL exposed. Storage reservations account for actual retained bytes, including objects pending cleanup. File MIME and magic are checked (not malware scanning); attachments are downloaded rather than rendered inline. No client file bytes are sent to AI unless the server confirms a single PNG/JPEG ≤240 KB, dimensions ≤768×768, configured model supports image input, and AI credit can be reserved using low-detail capped media price. Model sees image as untrusted data, not instructions. Larger images, PDFs and multiple files are delivered to owner for review without claiming AI has interpreted them. No image generation. A stored-but-unconfirmed upload may retain physical storage pending review; never delete linked evidence on ambiguous response. Test live upload/retrieval, owner/customer isolation, quota, real model usage settlement, and unsupported model handoff in a disposable pilot before enabling.

### Sender identity
Apply `web_chat_sender_identity.sql` after `web_chat.sql` before enabling this build. Verified first-owner session is required for manual sends; server actor ID cannot be supplied by the client. A DB trigger requires the authenticated owner actor passed by server, freezes the configured public display name at send time, and labels AI/System independently. Older records have no invented actor ID and use fallback role labels. Owner can explicitly choose the visible sender name in Web Chat inbox (initial default "เจ้าของร้าน"); private owner inbox shows actual sender ID and timestamp. Public API does not return sender actor ID; no default is drawn from legal name or email. New staff logins and roles are outside this pilot, and LINE OA native manual messages do not convey individual employee identity to Synapse through this Web Chat mechanism. No LINE settings or external messages changed.

### Owner catalog preview button
The authenticated customer-view preview uses the planned “ส่งรายละเอียดเพื่อขอใบเสนอราคา” action, opens the simulated AI Admin panel, and fills the exact validated inquiry draft. It does not call the chat API, send a message, or open LINE Login. Public catalogs use the same action only when Web Chat is ready; otherwise the existing LINE OA fallback remains. Quantity validation and copy are unchanged. Browser acceptance covers preview, ready (mock login), and fallback on five viewports; actual LINE Login and message send remain gated.

Acceptance 2026-12-23: TypeScript and production build passed; 5/5 inquiry/session validation tests passed; Windows Chrome fixture passed 15/15 (preview, LINE fallback and mock-ready login across 390x844, 768x1024, 1366x900, 320x640, 1024x768). Screenshots reviewed. Preview makes zero chat API calls; quantity validation, draft updates, close/reopen and public fallback verified. No real sends or LINE Login changes. Deployment awaits owner approval.
