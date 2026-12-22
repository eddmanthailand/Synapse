"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const sections = [
  { title: "ข้อมูลพื้นฐาน", fields: [["name", "ชื่อธุรกิจ"], ["type", "ประเภทธุรกิจ"], ["contact", "ช่องทางติดต่อ"], ["hours", "เวลาให้บริการ"], ["location", "ที่ตั้งหรือพื้นที่ให้บริการ"]] },
  { title: "แบรนด์และเรื่องราว", fields: [["story", "เรื่องราว วิสัยทัศน์ และพันธกิจ"], ["brand", "จุดเด่นและกลุ่มลูกค้า"]] },
  { title: "รายการธุรกิจ", fields: [] },
  { title: "ขั้นตอนการทำงาน", fields: [["workflow", "ขั้นตอนบริการและสิ่งที่ลูกค้าต้องเตรียม"]] },
  { title: "ผลงานและความน่าเชื่อถือ", fields: [["proof", "ผลงาน ประสบการณ์ และใบรับรอง"]] },
  { title: "รูปภาพและไฟล์", fields: [["files", "รายละเอียดสื่อและเอกสารธุรกิจ"]] },
  { title: "การรับลูกค้า", fields: [["intake", "ข้อมูลที่ต้องสอบถามลูกค้า"], ["ai_rules", "แนวทางการตอบและการส่งต่อให้คน"]] },
  { title: "ความเป็นส่วนตัว", fields: [["privacy", "การเก็บและใช้ข้อมูล"]] },
];

export default function BusinessSandbox() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("กำลังโหลดข้อมูลทดสอบ…");
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/admin/business-sandbox", { cache: "no-store" }).then(async (res) => {
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      if (active) { setValues(body.data); setReady(true); setStatus(body.updatedAt ? "โหลดข้อมูลที่บันทึกแล้ว" : "ยังไม่มีข้อมูลที่บันทึก"); }
    }).catch(() => { if (active) setStatus("โหลดข้อมูลไม่ได้ กรุณาลองใหม่"); });
    return () => { active = false; };
  }, []);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setStatus("กำลังบันทึก…");
    try {
      const res = await fetch("/api/admin/business-sandbox", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
      if (!res.ok) throw new Error();
      setStatus("บันทึกข้อมูลทดสอบแล้ว");
    } catch { setStatus("บันทึกไม่สำเร็จ กรุณาลองใหม่"); } finally { setSaving(false); }
  }
  return <div className="business-page">
    <div className="page-heading"><div><h1>ข้อมูลธุรกิจ</h1><p>พื้นที่ทดสอบฟอร์ม Owner</p></div><Link className="back-link" href="/admin/business-forms">← กลับฟอร์มธุรกิจ</Link></div>
    <div className="business-layout"><nav className="section-nav" aria-label="หัวข้อข้อมูลธุรกิจ">{sections.map((s, i) => <a key={s.title} href={`#section-${i}`}><span>{String(i + 1).padStart(2, "0")}</span>{s.title}</a>)}</nav>
      <form className="profile-sections" onSubmit={save}>{sections.map((s, i) => <section className="profile-section" id={`section-${i}`} key={s.title}><div className="profile-section-heading"><span>{String(i + 1).padStart(2, "0")}</span><div><h2>{s.title}</h2></div></div><div className="profile-fields">{s.fields.length ? s.fields.map(([key, label]) => <label className="profile-field" key={key}><span>{label}</span><textarea rows={key === "name" ? 1 : 3} maxLength={10000} disabled={!ready || saving} value={values[key] ?? ""} onChange={(event) => setValues({ ...values, [key]: event.target.value })} /></label>) : <p>จัดการสินค้า ราคา และเงื่อนไขในเมนูสินค้าและบริการ</p>}</div></section>)}<div className="profile-actions"><p role="status">{status}</p><button disabled={!ready || saving} type="submit">บันทึกข้อมูล</button></div></form>
    </div></div>;
}
