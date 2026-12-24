# Owner Assistant — Visual Action Playback

- ใช้ structured action และผลจาก handler ที่มี validation/tenant scope/confirmation/version check เดิม ไม่ใช่ computer-use model หรือการอ่าน screenshot.
- แผงพรีวิวแสดงหน้าเป้าหมาย ช่องที่เปลี่ยนและค่าเดิม/ใหม่ รวมถึงผู้รับและข้อความที่จะส่ง. Animation แสดง representation เท่านั้น ไม่บันทึกและไม่ส่งก่อน Owner ยืนยัน.
- เมื่อคำสั่งผ่านการยืนยัน ส่งคำสั่งไปที่ handler เดิม และแสดงสถานะสำเร็จเมื่อ handler/readback ยืนยัน. LINE accepted ไม่เท่ากับ delivery/read.
- จอใหญ่เปิดหน้าเป้าหมายใน workspace โดยคงผู้ช่วยเดิมไว้; ฟิลด์ข้อมูลธุรกิจที่มี anchor ถูกไฮไลต์เท่านั้น. หากฟอร์มมีร่างยังไม่ได้บันทึก guard จะไม่ทิ้งร่าง.
- มือถือหรือ tablet แนวตั้งแชตเป็นหลัก; เมนูเปิดรายละเอียดใน app shell และปิดกลับได้; tablet แนวนอนใช้ sidebar เมื่อมีพื้นที่.
- ปุ่มติดตั้งแอปพลิเคชันไปหน้า install ที่ใช้ manifest เดียวกับแชตหลักและ native install prompt. การติดตั้งจริงต้องให้ Owner ยืนยันบน browser/device. ไม่ใช้ปุ่ม maximize.
- Coverage รอบนี้: structured profile/catalog/operation proposals, ลูกค้า LINE/Web Chat reply, job proposal, นำเข้าลูกค้า, เพิ่มรูป/โลโก้, สถานะร้านชั่วคราว และร่างที่เติมในฟอร์ม. ยังต้องตรวจ roundtrip จริงครบทุก handler; ไม่อ้าง 100% จาก unit test.
