"use client";
import { useCallback, useEffect, useState } from "react";

type LineMessage = {
  line_user_id: string;
  line_message_id: string;
  message_type: string;
  body: string | null;
  occurred_at: string;
};
type Inbox = { configured: boolean; messages: LineMessage[] };
const displayText = (m: LineMessage) => m.message_type === "unsent" ?
  "ลูกค้ายกเลิกข้อความ" : m.message_type === "text" ? m.body ?? "" :
  "ได้รับข้อความชนิด " + m.message_type + " (ยังไม่รองรับการแสดงไฟล์)";
const displayTime = (time: string) => new Date(time).toLocaleString("th-TH", {
  timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "short",
});
export function LineTestInbox({ onBack }: { onBack(): void }) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/line-test-inbox", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setInbox(await response.json() as Inbox);
    } catch {
      setError("โหลดประวัติไม่ได้ กรุณาลองใหม่");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const rows = inbox?.messages ?? [];
  const senders = [...new Set(rows.map(m => m.line_user_id))];
  const active = senders.includes(selected) ? selected : senders[0];
  const thread = rows.filter(m => m.line_user_id === active).reverse();
  return (
    <div className="customer-chat-workspace">
      <header className="chat-workspace-heading">
        <div><h1>ลูกค้าและ Chat</h1><span className="chat-demo-label">LINE OA ทดสอบจริง</span></div>
        <button className="chat-text-button" onClick={onBack}>กลับ Mockup</button>
      </header>
      <div className="chat-workspace-tabs">
        <span>Synapse Test · @381nncre · รับข้อความจริงเท่านั้น</span>
        <button className="pin-primary" disabled={loading} onClick={() => void refresh()}>
          {loading ? "กำลังโหลด…" : "รีเฟรชข้อความ"}
        </button>
      </div>
      <p className="chat-notice" role="status">
        {error || (inbox?.configured ? "ตั้งค่าฝั่งเซิร์ฟเวอร์แล้ว · รอรับข้อความที่ตรวจสอบจาก LINE" :
          "ยังไม่ได้ตั้งค่าการเชื่อมต่อครบ")} · ยังไม่เปิดส่งข้อความหรือ AI อัตโนมัติ
      </p>
      <div className="chat-layout profile-hidden line-test-layout" data-mobile-pane="chat">
        <aside className="chat-inbox" aria-label="ลูกค้า LINE ทดสอบ">
          <div className="chat-inbox-toolbar"><h2>กล่องข้อความ LINE</h2></div>
          <div className="chat-inbox-items">{senders.map(id => (
            <button key={id} className="chat-inbox-item" aria-pressed={active === id}
              onClick={() => setSelected(id)}>
              <span className="chat-avatar">L</span>
              <span className="chat-inbox-copy"><span className="chat-inbox-name">LINE · {id.slice(-8)}</span>
              <span className="chat-inbox-last">{displayText(rows.find(m => m.line_user_id===id)!)}</span></span>
            </button>
          ))}
          {!senders.length && <p className="chat-empty">ยังไม่มีข้อความจริง</p>}</div>
        </aside>
        <section className="chat-thread" aria-label="ประวัติ LINE ทดสอบ">
          <header className="chat-thread-heading"><strong>{active ? "LINE · " + active.slice(-8) : "ประวัติข้อความ"}</strong></header>
          <div className="chat-message-area">
            {thread.map(m => <div key={m.line_message_id} className="chat-message incoming">
              <div className="chat-message-author">ลูกค้า <span className="chat-channel line">LINE OA</span></div>
              <p>{displayText(m)}</p><small>{displayTime(m.occurred_at)}</small>
            </div>)}
            {!thread.length && <p className="chat-empty">ข้อความเข้า LINE จะปรากฏที่นี่เมื่อเชื่อม Webhook สำเร็จ</p>}
          </div>
          <div className="chat-composer"><p className="chat-muted">แสดง 200 ข้อความล่าสุดของร้านทดสอบ · การตอบกลับยังไม่เปิด</p></div>
        </section>
      </div>
    </div>
  );
}
