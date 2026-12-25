# AI ผู้ช่วย: ตรวจความสามารถตามเมนูและช่องข้อมูล (23 ธ.ค. 2569)

เกณฑ์: การมีปุ่ม/ชื่อ action ไม่เท่ากับทดสอบผ่านทั้งระบบ; ต้องมีทางเรียก, validator เดียวกับหน้าเว็บ, การยืนยันก่อนบันทึก, การอ่านกลับ และทดสอบบัญชีจริง การตรวจในรอบนี้เป็นการตรวจ source/handler และ unit/build ไม่ใช่การทดสอบทุกคำสั่งผ่านโมเดลจริง

## Super Admin

| เมนู/ช่อง | สถานะหลังแก้รอบนี้ | สิ่งที่ยังต้องทำ |
|---|---|---|
| แผง AI ผู้ช่วย | ช่องพิมพ์/ส่ง/Enter/Shift+Enter, ขยาย/ย่อ, ข้อความตอบกลับ, เก็บประวัติชั่วคราว 20 เทิร์น, จำกัด context; ใช้โมเดล chat Super Admin และต้นทุนจริง OpenRouter แยก Owner | ทดสอบล็อกอินจริงและเรียกโมเดลจริง; ยังไม่มีประวัติข้ามการรีโหลด, ไฟล์แนบ, เสียง หรือสร้างภาพ |
| ภาพรวมระบบ | เปิดจากคำสั่งและแถบเมนูเดียวกัน | ยังไม่มี dashboard ธุรกิจ/สมาชิกจริง จึงไม่มีข้อมูลให้สรุป |
| การเชื่อมต่อ | เปิดเมนู และคำสั่งตรวจสถานะ/usage ใช้ provider checks ชุดเดียวกับหน้าเว็บ (OpenRouter/Thunder/Cloudflare/Supabase) | ไม่ให้ AI เข้าถึง secret หรือเขียน config; ผลจริงขึ้นกับสิทธิ์บัญชีและ API |
| AI Model: 4 profiles | อ่าน model_id, backup_model_id, markup_multiplier; เสนอแก้ primary/backup/Markup ตาม profile ยืนยันก่อน PUT เดียวกับฟอร์ม ตรวจรุ่นเดิมก่อนเขียน; ไม่ตั้ง markup ของ Super Admin, ไม่เปลี่ยนค่าที่ไม่ได้สั่ง | ต้องทดสอบคำสั่งภาษาจริงและยืนยัน/อ่านกลับจริงโดยใช้ค่าทดสอบที่ไม่กระทบใช้งาน; การเลือก image model ไม่ใช่การสร้างภาพ Super Admin จริง |
| ฟอร์มธุรกิจ | เปิดรายการแม่แบบ | แม่แบบรับสั่งทำเท่านั้นที่พร้อม; การแก้ข้อมูล Owner อยู่ในขอบเขต Owner ไม่ใช้ Super Admin แก้ข้าม tenant |
| Owner และบริการ | ยังปิด | ต้องสร้างเมนู/API ก่อน |
| Landing Page | ยังปิด | ต้องสร้างเมนู/API ก่อน |

## Owner (ตรวจย้อนหลังจาก registry, form bridge, action/route handlers)

| หน้า / กลุ่มช่อง | เชื่อมแล้วใน source | ช่อง/งานที่ยังไม่ครบหรือยังไม่ทดสอบจริง |
|---|---|---|
| ข้อมูลธุรกิจ / พื้นฐาน | ชื่อร้าน, บริษัท, ประเภทธุรกิจ, ช่องทางติดต่อ, ที่อยู่จริง, พื้นที่บริการ, legacy location, หมายเหตุเวลา, พิกัด | คำสั่งจริงทุกช่องและเปิดแท็บย่อยตามคำสั่ง |
| ข้อมูลธุรกิจ / เวลาและวันหยุด | โครงรายวัน/ช่วงพัก/นัดหมาย, วันหยุด, สถานะเปิดปิดชั่วคราว, ลบ/แทนโลโก้ (แนบภาพและยืนยัน) | คำสั่งคัดลอกตารางทั้งสัปดาห์, การเปลี่ยนปี/ตรวจวันหยุด และทดสอบอัปโหลดจริง |
| ข้อมูลธุรกิจ / แบรนด์ ขั้นตอน ผลงาน ไฟล์ การรับลูกค้า ความเป็นส่วนตัว | brand groups, story/brand legacy, workflow, proof, files, intake, ai_rules, privacy มี allowlist และ proposal | ตรวจกรอก/ล้างฟิลด์ที่อนุญาตเป็นรายช่องและฟอร์ม live |
| สินค้าและวัตถุดิบ | product: name/code/description/colors/colorHex/enabled/sizes/materialIds/materialRoles/offers/shippingPolicy/decorationIds; material: familyId/name/code/category/colors/colorHex/spec/unit/referencePrice/enabled; family: name/category; decoration: name/code/description/enabled/rules; policy: paymentTerms | การเปลี่ยน/ลบรายการระดับรายการแบบเฉพาะเจาะจง; การแก้รูป/ลบ/จัดลำดับรูปโดยตรง (สร้างภาพและบันทึกภาพสินค้าเป็นเส้นทางแยก); ต้องทดสอบ nested spec/price tiers/MOQ และการแก้ไม่ทับค่าเดิมครบทุกช่อง |
| แค็ตตาล็อกสินค้า | 7 ช่องข้อความ presentation (heroEyebrow, heroTitle, heroSummary, heroNote, collectionEyebrow, collectionTitle, footerNote) | เปิด/ปิดการเผยแพร่ด้วยผู้ช่วยยังไม่เชื่อม, ตรวจการเลือกตัวอย่าง/ลิงก์ |
| ลูกค้าและ Chat | เลือกห้อง, LINE draft/copy/push ยืนยัน, Web Chat reply ยืนยัน (gated), เพิ่มลูกค้า/นำเข้า Excel CSV PDF ตรวจซ้ำและ confirm | ผูกตัวตนลูกค้าเดิมกับ LINE/Web ผ่านผู้ช่วย, การค้นหาทะเบียนละเอียดทุกช่อง, สวิตช์ AI Admin/การตั้งค่าห้องครบทุกช่อง; Web Chat ยังรอ LINE Login |
| จัดการงาน | ค้น/กรองและรวมจำนวนจริง; create_request/edit_details/mark_quoted/confirm_order/set_status/add_event/add_step/set_step_done/add_payment/verify_payment; ตรวจ stale และ duplicate | แนบไฟล์หลักฐานจากแชตเข้า job/payment (หน้าเว็บมี), ตรวจคำสั่งจริงทุกฟิลด์และกรณีลูกค้าซ้ำ, เปิดประวัติแชตจาก job; สิทธิ์พนักงานยังไม่เปิด |
| AI Credit / พื้นที่จัดเก็บ | อ่านเครดิตพร้อมใช้/เปอร์เซ็นต์คงเหลือและเปิดเมนู | สรุปประวัติ usage/ledger ตามเงื่อนไข; ไม่เปิดให้โมเดลแก้เครดิตเอง |
| ภาพรวม / ติดตามหลังการขาย / การเชื่อมต่อ Owner / แพ็กสมาชิก / พนักงานและสิทธิ์ | ยังไม่เปิดเมนูจริง | พัฒนาฟีเจอร์และ capability พร้อมกัน ไม่ทำแค่ prompt |

### Owner Harness Advisor (24 ธ.ค. 2569)
- profile capability registry มี harness_review และ harness_preview; ใช้ข้อมูล snapshot ที่บันทึกจริง, Core read-only, registry แม่แบบ, กติกาตรวจข้อมูลและ preview ผ่านตัวคำนวณเดิม. การเสนอแก้ tone/length และสวิตช์ราคาประเมิน on/off ใช้ profile action/confirmation และ shared enum validation; คำสั่งเปิด/ปิดราคาประเมินตรงใช้ proposal แบบ deterministic โดยไม่หักเครดิต; form draft ไม่ใช่การบันทึก. Web/LINE model ใช้เฉพาะค่าที่รองรับ, ไม่รับ free-form ai_rules เป็นกติกา. Web price toggle ป้องกันราคาโดยไม่พึ่งโมเดล; LINE quote parity ยังรอ.
- มาตรฐาน 100% ของ Owner: ทุกปุ่ม/ฟิลด์ที่เปิดใช้งานต้องทำได้ผ่านผู้ช่วยโดยใช้ handler/validator/สิทธิ์เดียวกัน; ระบุสถานะที่ยังไม่ครบใน checklist เดิม ไม่ถือว่า navigation หรือ source review เป็นผลทดสอบจริง. ฟังก์ชันใหม่ต้องเพิ่ม capability/ทดสอบร่วมทันที.
- ทดสอบหน่วย + TypeScript/build และ responsive Chromium fixture ผ่าน 5/5; manual save/load และ assistant proposal/confirmation/refresh ผ่านกับ mock API. ยังไม่ยืนยัน round trip ของโมเดลและ Supabase จริงบน test tenant; รอ acceptance/อนุญาตก่อน deploy.

## ลำดับถัดไป

1. ทดสอบ Super Admin จากบัญชีจริง: พิมพ์ ส่ง เปิดเมนู ตรวจสถานะ อ่านการตั้งค่า แสดงต้นทุน เปรียบเทียบก่อน/หลัง และยกเลิกก่อนบันทึก; ไม่เปลี่ยน model หรือ markup production เพื่อทดสอบโดยไม่มีค่าที่กำหนดชัดเจน
2. ทดสอบ Owner ตามรายการระดับฟิลด์ด้วยข้อมูลทดสอบที่ย้อนคืนได้; เติม capability ที่ขาดเฉพาะเมนูที่เปิดแล้ว แล้วค่อยตรวจเมนูใหม่พร้อม API
3. ระบบ LINE Login และพนักงานยังคงตาม gate เดิม; ไม่เปิดใช้ในรอบนี้

### Owner capability parity audit (24 ธ.ค. 2569 — candidate, ยังไม่ deploy)

ขอบเขต: เมนู Owner ที่เปิดใช้งานจริงใน `OwnerPreviewWorkspace` รวมตัวช่วยหน้าจอเล็กและเมนูย่อย; ฟังก์ชันที่ยังปิดตาม feature gate ไม่ถูกอ้างว่าพร้อมใช้. ตารางข้างบนเป็นประวัติ gap ก่อนรอบนี้; ตารางนี้เป็นสถานะล่าสุด. ทุก mutation ต้องตรวจ tenant และค่าก่อนแก้, แสดงก่อน–หลัง/ยืนยัน, ใช้ validation/handler เดียวกับ UI, ตรวจผลที่บันทึกกลับ. การเปิดหน้าหรือแสดงคำแนะนำอย่างเดียวไม่ถือว่าแก้ข้อมูลสำเร็จ.

| หน้า / กลุ่ม control | วิธีทำงานผ่าน AI ผู้ช่วยใน candidate | สถานะหลักฐาน |
|---|---|---|
| ข้อมูลธุรกิจ: 8 หมวด, ช่องข้อความ, brand, workflow, service/privacy, AI policy, รูปโลโก้ | profile allowlist, remove/replace logo, policy review/preview, เปิดหมวดย่อย; แกน Harness read-only | unit/handler + responsive fixture; อัปโหลดและ model จริงยังรอ |
| ชั่วโมงรายวัน/ช่วงพัก/คัดลอกทั้งสัปดาห์/ปิดชั่วคราว/วันพิเศษ/วันหยุดรายปี | hours, availability, hours_copy, hours_exception, holiday_year; เก็บปีเก่าและค่าอื่น | unit; บัญชีจริงยังรอ |
| ที่ตั้ง/พิกัด/ค้นหา Places | pin หรือเปิดตัวเลือก Google Places เดียวกับหน้า UI; ยืนยันผลจริงก่อนบันทึก | source/fixture; Places จริงยังรอ ไม่เดาพิกัด |
| สินค้า / ไซซ์ / วัตถุดิบ / กลุ่ม / สเปก / สี / MOQ / ช่วงราคา / decoration / payment terms | product, material, family, decoration, policy; nested field validation, ค้นหารายการแล้วเปิดรายการจริง | unit/handler; matrix ทุกฟิลด์บนข้อมูลจริงยังรอ |
| รูปสินค้า, วัตถุดิบ, hero | ใช้ pipeline เดิมรับรูปจริง, จัดลำดับ/ลบ asset ID ที่มีอยู่, preview/confirm, shared upload; เทียบ HEX จากภาพเป็นตัวอย่างให้ Owner ยืนยัน; โหลดตัวอย่างเฉพาะคลังว่าง | source/unit; storage จริงยังรอ |
| สร้าง/แก้ภาพและประวัติ | model, ratio, quality, background, งบ, reference, history/download, บันทึกภาพ PNG ล่าสุดลงสินค้าที่ระบุ | unit; ไม่เรียกโมเดลเสียเงินหรืออัปโหลดจริงในรอบนี้ |
| แค็ตตาล็อก | 7 ช่องข้อความ, hero asset, เปิด/หยุดเผยแพร่, อ่าน/คัดลอกลิงก์ที่เผยแพร่จริง, เปิด preview | integration fixture และ browser confirm/readback |
| ลูกค้าและ Chat / LINE | ค้นชื่อ/บริษัท/เบอร์/อีเมล, เพิ่มและนำเข้าไฟล์พร้อม preview, ผูก identity ที่ยืนยันแล้ว, สวิตช์ AI ต่อห้อง, draft/copy/ส่งพร้อมยืนยัน, เสียงแจ้งเตือนอุปกรณ์ | unit/handler/fixture; ไม่ส่งข้อความจริงหรือเปลี่ยนห้องจริง |
| Web Chat | อ่าน/เลือกห้อง, draft/reply, เปิด/พัก AI, ชื่อผู้ตอบ, ประวัติและข้อมูลลูกค้า | integration fixture ตรวจ isolation/CAS และ browser confirm/readback |
| จัดการงาน | ค้น/กรอง, ใบเสนอราคา, ยืนยันงาน, ขั้นงาน, ผู้รับผิดชอบ, ยอดชำระ/ปรับยอด/ยืนยัน, แนบไฟล์หลักฐานในคำสั่งเดียว (ใช้ไฟล์ต้นฉบับจริง), เปิดประวัติแชต/ดาวน์โหลดหลักฐาน | unit/handler; job storage/concurrency บัญชีจริงยังรอ |
| AI Credit / quota | อ่านยอดพร้อมใช้และพื้นที่, อ่าน ledger/usage ล่าสุดตาม API จริง (100 รายการ ไม่อ้างว่าเป็นยอดตลอดอายุ), เปิด tab | unit/fixture; ไม่ให้แก้เครดิตโดยพลการ |
| การนำทาง / การแจ้งเตือนและอุปกรณ์ | เปิดหน้า/แท็บ/รายการตามคำสั่ง, notification center, เปิด/ปิดเสียง, เริ่ม/เลือกประวัติสนทนา | source/fixture; OS/browser permission, เลือกไฟล์จากเครื่อง และการยืนยัน OAuth ยังต้องอาศัยผู้ใช้ตามสิทธิ์ |
| ภาพรวม / หลังการขาย / การเชื่อมต่อ / สมาชิก / พนักงาน | เมนูยังปิดตาม product gate | นอกขอบเขต parity ของฟังก์ชันที่เปิด; ต้องเพิ่ม assistant handler+test พร้อม feature ใหม่ |

เกณฑ์การรับงานจริง (ยังไม่ผ่านครบ): ทำคำสั่งภาษาคนบน Owner test tenant, ตรวจทุก field/control ที่เปิด (รวม nested/remove), อ่านก่อน–หลังจาก Supabase จริง, ยืนยันเมื่อมีผลกับลูกค้าหรือข้อมูลร้าน, ป้องกัน stale/duplicate/ข้าม tenant, ทดสอบ LINE/Web Chat/ไฟล์/AI Credit/Google Maps ด้วยบัญชีทดสอบที่อนุญาต. ไม่รับรอง 100% จากรายชื่อ action หรือ mock API เพียงอย่างเดียว. ห้าม deploy อัตโนมัติจากผล mock.


### 24 ธ.ค. 2569 — Local Owner Chat / PWA / Visual Playback
- หน้าทดสอบฟอร์ม Super Admin แสดงชื่อฟอร์มจริงจาก registry; ไม่เปลี่ยนหน้า Owner จริง
- PWA: แชตเป็นหน้าหลัก มีเมนูที่เปิดใช้งานเรียงตามหลังบ้าน ใช้คอมโพเนนต์และสิทธิ์ชุดเดียวกัน; จอแคบคงแชตไว้หลังรายละเอียด จอกว้างแสดงควบคู่; ปุ่มติดตั้งแยกจากขยายหน้าต่าง
- การอ่านข้อมูลธุรกิจ: คำถามภาพรวมอ่าน snapshot ที่บันทึกจริงจากทุกหน้าด้วยคำสั่ง deterministic (ไม่ใช้ AI Credit); ผลจริงผ่าน Chrome ใน test tenant, รูปแบบคำสั่งอื่นอาศัย context/action registry และยังไม่ยืนยัน parity ทุกฟิลด์
- Visual Playback: structured proposal ที่ตรวจแล้ว -> แสดงค่าเดิม/ใหม่หรือข้อความที่จะส่ง -> รอยืนยัน -> เรียก handler เดิม -> ผลจริงหลัง readback/LINE รับคำขอ; ไม่อ่านภาพจอ/ไม่เรียกโมเดลระหว่าง animation; จอใหญ่เปิดเมนูและไฮไลต์ฟิลด์ที่ผูก anchor; ไม่แก้ฟิลด์จริงก่อนยืนยัน; ยังคงต้องทดสอบทุกชนิด action และ actual save/send
- คำขอประเมินราคามีสถานะรายใบและการยกเลิกพร้อมประวัติ แยกจาก AI control; table migration 20261224104825 ใช้กับฐานทดสอบแล้ว; LINE mark-as-read และ LINE Manager URL ได้รับอนุมัติและ apply ฐานทดสอบ 20261224115013 / 20261224115018 แล้ว; ยังต้องทดสอบ LINE webhook บนเวอร์ชันที่จะ deploy
- LINE Manager URL ต้อง Owner ตรวจห้องจริงและยืนยันก่อนผูก ห้ามอนุมานจากชื่อหรือ Messaging API ID; URL validation และ unique ต่อ tenant; ทดสอบเซิร์ฟเวอร์ readback จากทะเบียน EDD ทั้ง LINE และ Web Chat แล้ว; เก็บถาวรเฉพาะลิงก์ที่ตรวจสอบจริง ไม่ใช้ชื่อจับคู่
- ไม่เพิ่มเพดาน AI Credit, ไม่เปลี่ยน webhook, ไม่เผยแพร่ production; เกณฑ์รับงานต้องแยกการทดสอบ code/fixture/local test/production.

- QA สอง migration: ตรวจ RLS/grants, ทดสอบ insert → marked (ล้าง token), cascade, ป้องกัน URL ซ้ำและ host ไม่ถูกต้อง, unlink; rollback เทสทั้งหมดเหลือแถวจำลอง 0. EDD mapping เดิมถูกเก็บถาวรและอ่านกลับทั้งสอง channel. ยังไม่มี token จาก webhook เวอร์ชันใหม่ จึงยังไม่อ้างว่า LINE แสดงอ่านจริงแล้ว.

- Owner Assistant Budget Gate: คำสั่งที่ parse ได้และคำตอบต่อเนื่องที่มี structured state ไม่เรียกโมเดล; สำหรับคำถามอื่นเลือก scope ตามข้อความ, คงข้อความล่าสุดและไฟล์แนบเดิม, ย่อประวัติ/ข้อมูลที่ไม่เกี่ยวข้องตามลำดับพร้อม contextCoverage; เก็บ identity และเลขคำขออ้างอิง; ไม่เพิ่มเพดาน 10 บาท. หากข้อมูลยังไม่พอดีให้ถามเจาะหัวข้อโดยไม่จองเครดิต ไม่แจ้งว่าผู้ใช้เครดิตหมด. ไม่นับผล dry-run ว่าโมเดลตอบจริง.


### 2026-12-24 Owner assistant multi-agent checkpoint (local only)
- Planner uses configured backup model (main if absent); reads the shared Owner menu/action registry and the actual business form section metadata. Its typed plan selects domains, profile field keys and search terms. Main uses the configured main model. Reviewer independently checks analysis and proposed changes, fails closed on unapproved proposals; existing server validation and Owner confirmation remain required. Explicit deterministic commands remain model-free.
- Each model stage uses an independently reserved/settled deterministic ledger ID; current model pricing caps are derived from OpenRouter model catalog and used for both reservation and provider limits. 10 THB per-stage internal reserve ceiling retained; markup from Super Admin. No production push/deploy or DB migration.
- TypeScript passed. Live model routing, review and real owner acceptance are still pending. Do not claim complete Assistant parity. Next: replay the intake analysis question on local preview or Cloud Codex authorized test environment, inspect model-stage usage, test stale proposals, retry/idempotency, cross-menu reads, typed plan selection for ambiguous language and review rejection.


### 24 ธ.ค. 2569 — Overnight actual acceptance checkpoint (local only)
- See `docs/Owner_Assistant_Overnight_QA_20261224.md` for precise test IDs, database read-back, confirmed vs pending, model costs. Actual confirmed cross-menu business advice and multi-field edits; text Visual Playback preserves real input until explicit confirmation; split hours and exception set/remove; image creation and reuse into disabled catalog products; product text create, contextual nested pricing and color/code safeguards; owner test Web reply and persistent receipt, LINE selected-room draft and exact quote state; CRM create/duplicate rejection and job request/partial detail edit.
- Planner/Reviewer have explicit structured output contracts and independent server evidence for CRM duplicates, job numbers/details, image workflow and reply channel. Model output never commits independently. New duplicate code/unsupported primary color validation preserves unrelated existing catalog edits.
- 177 code cases and earlier 40/40 simulated-data viewport cases passed; latest local Build/QA must be re-run after final changes. No production push/deploy or live webhook change. Remaining tests include live LINE read receipt/new webhook, job transition/payment/concurrency, other fields and actual file/quota/maps; do not call 100% parity verified.

- Additional verified: actual test LINE Push to Boss own EDD test room accepted by provider, persisted receipt and no Web duplication; stale action CAS blocked over-writes; job quote/accept/step lifecycle and duplicate step no-op verified. LINE read receipt and new webhook still pending; no production deployment.

- Latest actual local QA: material family/spec atomic create, enabled=false/no product links or invented price; decoration rule with exact size/colors/price, disabled draft; job receipt unverified then verified (7,000 due → 5,000; duplicate prevented), date/assignee workload queries and auto wide-screen results. Actual PWA phone, tablet, desktop detail navigation and one compact section selector. Code 184 tests passed on 2f73424, build passed; 40/40 responsive fixture from earlier run and latest rerun pending. CSV real browser upload still requires Owner manual temporary extension permission; BOM parser/duplicate fixture passed. LINE acceptance and pause expiration verified, but fresh inbound auto-response and read receipt not live verified. See overnight QA doc. No production deployment or main push.

### 24 ธ.ค. 2569 — ทะเบียนทีมและผู้รับผิดชอบ (local only)
- Owner > พนักงานและสิทธิ์ ใช้ทะเบียนภายในแยกจากลูกค้า; ไม่มีบัญชีเข้าสู่ระบบหรือเพิ่มสิทธิ์พนักงานในระยะนี้. Desktop/PWA ใช้ route registry เดียวกัน `/admin/staff-preview`.
- API `/api/admin/owner-staff` ผ่าน test-owner guard; RLS เปิดและอนุญาตเฉพาะ server select/insert/update; duplicate team guard, version CAS, confirmation, no-op, พัก/เปิดใช้โดยไม่ลบข้อมูล. ทดสอบข้อมูล QA จริง 8 ทีม (ตัด 2/เย็บ 3/แพ็ก 1/ขนส่ง 2); cross-owner read/edit ปฏิเสธ; ทดสอบสลับสถานะแล้วเปิดใช้คืนครบ 8.
- Owner Assist: helper `prepareStaffProposal` ใช้ fields/validator และ version เดียวกับ UI, `filterStaffQuery` รองรับค้นหาทีม. Navigation เปิดได้; งานเชื่อม model/confirmation receipt ของ roster mutation ยังต้องทำและทดสอบก่อนประกาศ parity. ไม่สับสนกับการให้สิทธิ์ผู้ใช้จริงหรือ customer AI Admin.
- TypeScript ผ่าน; staff validator/helper 5/5 และ static UI desktop/PWA 2/2 ผ่าน; responsive fixture แยกจาก Chrome จริงผ่าน 5/5 (mock API data: preview, confirm, readback, PWA; ไม่ใช่ authenticated browser acceptance). No production deployment. รายละเอียด `docs/Owner_Staff_Directory_Pilot.md`.

### Late-evening capability checkpoint (local only)
- Customer job preview and selected-job AI read verified on actual local EDD; separate public projection and verified-identity lookup. Direct job draft/image and relink actual save confirmed. No external status message or deployment.
- Catalog private cost: manual + confirmed AI update of saved unit cost, separately authorized and audited; never in customer catalog. Profit reporting not implemented.
- Product action supports optional basePricing fields with explicit enable/disable and partial surcharge/base changes; legacy offers preserved, 0 vs blank distinguished, quote calculator uses resolved pricing. Bulk selling price action supports legacy product/material/decoration scopes and fails closed for active base-price product. Code tests passed; live AI and responsive base-price checks pending.
- Voice UI and configuration done; actual model handshake passed, voice audio/credit settlement disabled pending safe relay. See QA and pilot docs; do not describe voice as ready.

### 25 Dec 00:05 scheduled local pricing acceptance
- Actual disabled test product: base 300 + 0/20/50, save/reload, 5 viewports; fixed mode confirmation label. Exact code-based Assistant surcharge proposal 20 -> 25 confirmed and read back actual 325, other two resolved values unchanged. Legacy tiers 80/70 remained accessible; no price changes in enabled products. Broad request without action safely rejected; exact deterministic command passes; bulk active base policy pending. Targeted 30 tests and TypeScript passed.

### 25 Dec 00:31 pre-release update
- Atomic customer status service RPC migration 20261224172749 applied/tested after rollback fixture. Actual authenticated EDD Web Chat reports own job, denies another test customer job. No extra AI cost or private details, no real LINE delivery; localOnly sends fail closed.
- Staff writes now wired through confirmed shared operation; mock handler and unit tests passed, live AI acceptance pending. No actual staff accounts/access rights created.
- Bulk active base mode explicit base-only/base+specific surcharge, before/after resolved values and cent-rounding warning; no standalone reference pricing change without scope. Code tests passed.
- Voice native OpenAI 403; Azure zero-inference handshake and provider record verified, output cap not echoed. Server-owned guard and ledger draft not exposed. No deploy until all agreed acceptance passes.

### 25 Dec 17:xx — Jobs master/detail and readable production matrix (local)
- Owner asks for compact search on left, two equal desktop panes when selecting a job, portrait cards of matching width/height that wrap across the full list board before selection. Narrow view uses list/detail back navigation. All existing filters, create, job selection, and owner job context/shared mutation handlers remain. No new database action or permission.
- Shared production narrative renderer in Jobs and Owner customer-job preview validates existing canonical grid, checks row and column totals and explicit zero, and uses readable table. Malformed or free-form narrative stays verbatim; job quantity mismatch is visibly flagged. No persisted narrative, job, quantity, or customer records changed.
- Actual Local EDD JOB-000002 preserved all 20 cells and totals XS 6, S 20, M 9, L 1 = 36. Desktop 1920 wide, 1366, 1024, 768, 390, 320 responsive checks: no document-wide horizontal overflow; 320 narrow table scrolls internally. 180x226 equal desktop cards and 172x212 matching phone cards; mobile back returned to list. TypeScript and five production-draft code tests passed. No live model calls, writes, production deploy, or full build for this local UI iteration yet.
- Follow-up owner correction: desktop now keeps both equal-width panes visible from initial load, even without a selected job. Fixed portrait card dimensions remain; narrow list/detail navigation stays. Stable document scrollbar gutter avoids width shifts when opening long job details.
- Owner detail refinement: compact themed header/status, separate detail/photo, financial summary tiles, compact workflow and payment rows; adding payment and progress each use collapsed disclosures, and the entire progress history is closed by default with count. History is newest-first while preserving all source events, visibility and evidence. Actual JOB-000001 showed 7,000/2,000/5,000, all nine events and existing workflow; disclosure open/close and form visibility passed without saving or changing data. Responsive 1366, 1024, 768, 390, 320 expanded form and detail bounds passed, TypeScript passed. Local only.

## 25 Dec 17:xx — Storage optimization (local only)
- Actual dedicated test owner Storage snapshot: 11,770,059 bytes used of 50,000,000; catalog source originals 21 objects/8,211,101 bytes, display 738,580, small 127,174, LINE JPEG 243,241; 2 generated PNG results 2,432,021 bytes and job evidence 17,942 bytes. No deletions.
- Owner decides source originals remain on their machine. New catalog and logo clients send only prepared WebP variants and MIME metadata; optional LINE-compatible JPEG stays for actual delivery. Legacy payload accepted only after validation, source is not persisted. Storage quota reserves actual saved variants only; catalog save/hero validation no longer demands an original. Existing original objects stay untouched and charged until separately approved cleanup. Generated history and independent job evidence remain intact.
- 13 mock quota/API tests and TypeScript passed, no live new upload or production deployment yet. Next verify real synthetic upload and readback/copy, plus all legacy dependency coverage before release. Do not delete originals without explicit approval.
