"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Delivery = "pending" | "accepted" | "failed" | "unknown";
type LineMessage = {
  line_user_id: string;
  line_message_id: string;
  message_type: string;
  body: string | null;
  occurred_at: string;
  from?: "customer" | "owner";
  request_id?: string;
  status?: Delivery;
};
type Inbox = { configured: boolean; messages: LineMessage[] };
type Draft = { text: string; requestId?: string };
const deliveryLabel: Record<Delivery,string> = {
  pending: "กำลังส่ง / รอตรวจสอบ", accepted: "LINE รับคำขอแล้ว",
  failed: "ส่งไม่สำเร็จ", unknown: "ยังยืนยันผลการส่งไม่ได้",
};
const displayText = (m: LineMessage) => m.message_type === "unsent" ?
  "ลูกค้ายกเลิกข้อความ" : m.message_type === "text" ? m.body ?? "" :
  "ได้รับข้อความชนิด " + m.message_type + " (ยังไม่รองรับการแสดงไฟล์)";
const displayTime = (time: string) => new Date(time).toLocaleString("th-TH", {
  timeZone: "Asia/Bangkok", dateStyle: "short", timeStyle: "short",
});
export function LineTestInbox({ onBack }: { onBack(): void }) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState("");
  const [sending, setSending] = useState(false);
  const [drafts, setDrafts] = useState<Record<string,Draft>>({});
  const sendingLock = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await fetch("/api/admin/line-test-inbox", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setInbox(await response.json() as Inbox);
      setError("");
    } catch {
      setError("โหลดประวัติไม่ได้ กรุณาลองใหม่");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if(document.visibilityState === "visible" && !sendingLock.current) void refresh(true);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const rows = inbox?.messages ?? [];
  const senders = [...new Set(rows.map(m => m.line_user_id))];
  const active = senders.includes(selected) ? selected : senders[0];
  const thread = rows.filter(m => m.line_user_id === active).reverse();
  const draft = (active ? drafts[active] : undefined) ?? { text: "" };
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [active, thread.length]);

  async function send(userId: string, text: string, requestId: string, isDraft: boolean) {
    if (sendingLock.current || !inbox?.configured || !text.trim()) return;
    sendingLock.current = true;
    setSending(true);
    setNotice("");
    if (isDraft) setDrafts(prev => ({...prev,[userId]:{text,requestId}}));
    let message = "ยังยืนยันผลการส่งไม่ได้ กดส่งซ้ำเฉพาะข้อความเดิมเพื่อป้องกันข้อความซ้ำ";
    try {
      const response = await fetch("/api/admin/line-test-inbox/send", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({userId, text, requestId}),
      });
      const result = await response.json();
      if (result.status === "accepted") {
        message = "LINE รับคำขอส่งข้อความแล้ว";
        if (isDraft) setDrafts(prev => ({...prev,[userId]:{text:""}}));
      } else if (result.status === "failed") {
        message = "LINE ปฏิเสธข้อความ กรุณาตรวจการเชื่อมต่อหรือโควตา";
        if (isDraft) setDrafts(prev => ({...prev,[userId]:{text}}));
      } else if (result.expired) {
        message = "หมดช่วงส่งซ้ำอย่างปลอดภัย กรุณาตรวจ LINE ก่อนส่งใหม่";
      } else if (result.error) message = result.error + " · หากลองอีกครั้ง จะใช้รหัสข้อความเดิม";
    } catch { /* keep the draft and original retry key */ }
    finally {
      await refresh(true);
      setNotice(message);
      setSending(false);
      sendingLock.current = false;
    }
  }

  return (
    <div className="customer-chat-workspace">
      <header className="chat-workspace-heading">
        <div><h1>ลูกค้าและ Chat</h1><span className="chat-demo-label">LINE OA ทดสอบจริง</span></div>
        <button className="chat-text-button" onClick={onBack}>กลับ Mockup</button>
      </header>
      <div className="chat-workspace-tabs">
        <span>Synapse Test · @381nncre</span>
        <button className="pin-primary" disabled={loading} onClick={() => void refresh()}>
          {loading ? "กำลังโหลด…" : "รีเฟรชข้อความ"}
        </button>
      </div>
      <p className="chat-notice" role="status">
        {error || notice || (inbox?.configured ? "เชื่อมต่อ LINE OA แล้ว · แอดมินตอบได้" :
          "ยังไม่ได้ตั้งค่าการเชื่อมต่อครบ")}
      </p>
      <div className="chat-layout profile-hidden line-test-layout" data-mobile-pane="chat">
        <aside className="chat-inbox" aria-label="ลูกค้า LINE ทดสอบ">
          <div className="chat-inbox-toolbar"><h2>กล่องข้อความ LINE</h2></div>
          <div className="chat-inbox-items">{senders.map(id => (
            <button key={id} className="chat-inbox-item" aria-pressed={active === id}
              onClick={() => {setSelected(id);setNotice("");}}>
              <span className="chat-avatar">L</span>
              <span className="chat-inbox-copy"><span className="chat-inbox-name">LINE · {id.slice(-8)}</span>
              <span className="chat-inbox-last">{displayText(rows.find(m => m.line_user_id===id)!)}</span>
              <span className="chat-care-badge human">แอดมินดูแล</span></span>
            </button>
          ))}
          {!senders.length && <p className="chat-empty">ยังไม่มีข้อความจริง</p>}</div>
        </aside>
        <section className="chat-thread" aria-label="ประวัติ LINE ทดสอบ">
          <header className="chat-thread-heading"><strong>{active ? "LINE · " + active.slice(-8) : "ประวัติข้อความ"}</strong>
            <div className="chat-thread-controls">
              <span className="chat-care-badge human">แอดมินดูแล</span>
              <button type="button" className="chat-ai-switch" role="switch" aria-checked={false}
                aria-label="AI Admin LINE OA" title="รอระบบ AI Credit ก่อนเปิดตอบจริง" disabled>
                <span>AI Admin</span><i aria-hidden="true"/><span>ปิด</span>
              </button>
            </div>
          </header>
          <div ref={scrollRef} className="chat-message-area">
            {thread.map(m => <div key={m.line_message_id} className={"chat-message "+(m.from==="owner"?"outgoing":"incoming")}>
              <div className="chat-message-author">{m.from==="owner"?"Owner":"ลูกค้า"} <span className="chat-channel line">LINE OA</span></div>
              <p>{displayText(m)}</p><small>{displayTime(m.occurred_at)} {m.status && " · " + deliveryLabel[m.status]}</small>
              {m.request_id && m.body && (m.status==="pending"||m.status==="unknown") &&
                <button className="chat-text-button" disabled={sending || !inbox?.configured}
                  onClick={()=>void send(m.line_user_id,m.body!,m.request_id!,false)}>ตรวจและส่งซ้ำรหัสเดิม</button>}
            </div>)}
            {!thread.length && <p className="chat-empty">ข้อความเข้า LINE จะปรากฏที่นี่เมื่อเชื่อม Webhook สำเร็จ</p>}
          </div>
          <form className="chat-composer" onSubmit={e=>{e.preventDefault(); if(active)void send(active,draft.text,draft.requestId??crypto.randomUUID(),true)}}>
            <div className="chat-compose-top">
              <span>ตอบผ่าน LINE OA</span>
              <button className="chat-text-button" type="button" disabled>✦ AI ช่วยร่าง · รอ AI Credit</button>
            </div>
            <textarea aria-label="พิมพ์ข้อความจริง" placeholder="พิมพ์ข้อความถึงลูกค้าทดสอบ"
              value={draft.text} maxLength={5000} disabled={!active||sending||!!draft.requestId||!inbox?.configured}
              onChange={e=>{if(active)setDrafts(prev=>({...prev,[active]:{text:e.target.value}}))}}/>
            <div className="chat-compose-actions">
              <small>Push Message · ใช้โควตา LINE 1 ข้อความเมื่อส่งสำเร็จ · ไม่หัก AI Credit</small>
              <button type="submit" className="pin-primary" disabled={!active||sending||!inbox?.configured||!draft.text.trim()}>
                {sending?"กำลังส่ง…":draft.requestId?"ส่งซ้ำรหัสเดิม":"ส่งข้อความ ↗"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
