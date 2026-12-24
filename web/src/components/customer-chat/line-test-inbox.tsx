"use client";
import {OwnerCustomerRegistry} from "@/components/owner-customer-registry";
import {testCatalogUrl} from "@/lib/catalog/public-url";
import { useCallback, useEffect, useRef, useState } from "react";

type Delivery = "pending" | "accepted" | "failed" | "unknown";
type LineMessage = {
  line_user_id: string;
  line_message_id: string;
  message_type: string;
  body: string | null;
  occurred_at: string;
  from?: "customer" | "owner" | "ai";
  request_id?: string;
  status?: Delivery;
  rich?:boolean;
};
type Control={line_user_id:string;enabled:boolean;waiting:boolean;human_until:string|null};
type Inbox = { configured: boolean; messages: LineMessage[]; controls?:Control[] };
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
export function LineTestInbox() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState("");
  const [sending, setSending] = useState(false);
  const [changingControl,setChangingControl]=useState(false);
  const [view, setView] = useState<"chat" | "customers">("chat");
  useEffect(()=>{const p=new URLSearchParams(location.search);if(p.get("view")==="customers")setView("customers");const id=p.get("customer");if(id&&/^U[0-9a-f]{32}$/i.test(id)){setSelected(id);setMobilePane("chat");}},[])
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [profileOpen, setProfileOpen] = useState(true);
  const [mobilePane, setMobilePane] = useState<"list" | "chat" | "profile">("list");
  const [profiles, setProfiles] = useState<Record<string,string | null>>({});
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
    const changed=()=>void refresh(true);window.addEventListener("owner-data-changed",changed);
    const timer = window.setInterval(() => {
      if(document.visibilityState === "visible" && !sendingLock.current) void refresh(true);
    }, 8000);
    return () => {window.clearInterval(timer);window.removeEventListener("owner-data-changed",changed);};
  }, [refresh]);

  const rows = inbox?.messages ?? [];
  const senders = [...new Set(rows.map(m => m.line_user_id))];
  const name = (id: string) => profiles[id] || "LINE · " + id.slice(-8);
  const controlFor=(id:string)=>inbox?.controls?.find(c=>c.line_user_id===id);
  const careFor=(id:string)=>{const c=controlFor(id);return c?.waiting?"waiting":c?.enabled&&!(Date.parse(c.human_until??"")>Date.now())?"ai":"human"};
  const careLabel=(id:string)=>({ai:"AI ดูแล",human:"แอดมินดูแล",waiting:"รอแอดมิน"}[careFor(id)]);
  const filtered = senders.filter(id => (filter === "all" || filter === careFor(id)) &&
    [name(id), displayText(rows.find(m => m.line_user_id === id)!)].join(" ").toLowerCase().includes(query.toLowerCase()));
  const active = filtered.includes(selected) ? selected : filtered[0];
  const activeControl=active?controlFor(active):undefined;
  useEffect(()=>{const collect=(e:Event)=>{if(active&&view==="chat")(e as CustomEvent<{accept:(r:string)=>void}>).detail.accept(active);};window.addEventListener("synapse-owner-room-context",collect);return()=>window.removeEventListener("synapse-owner-room-context",collect);},[active,view]);
  async function toggleAi(enabled = !activeControl?.enabled){
    if(!active||changingControl)return;
    setChangingControl(true);setNotice("");
    try{const response=await fetch("/api/admin/line-test-inbox/control",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({userId:active,enabled})});const result=await response.json();if(!response.ok)throw Error(result.error??"บันทึกไม่สำเร็จ");await refresh(true);}
    catch(error){setNotice(error instanceof Error?error.message:"บันทึกไม่สำเร็จ");}
    finally{setChangingControl(false);}
  }
  const profileLoaded = active ? Object.prototype.hasOwnProperty.call(profiles, active) : false;
  useEffect(() => {
    if (!active || profileLoaded) return;
    const controller = new AbortController();
    fetch("/api/admin/line-test-inbox/profile?userId=" + encodeURIComponent(active), { cache: "no-store", signal:controller.signal })
      .then(r => r.ok ? r.json() : null)
      .then(result => { if (!controller.signal.aborted) setProfiles(prev => ({...prev,[active]:result?.profile?.displayName ?? null})); })
      .catch(() => { if (!controller.signal.aborted) setProfiles(prev => ({...prev,[active]:null})); });
    return () => controller.abort();
  }, [active, profileLoaded]);
  function select(id: string) { setSelected(id); setNotice(""); setProfileOpen(true); setMobilePane("chat"); }
  function openView(next: "chat" | "customers") { setView(next); setQuery(""); setFilter("all"); setMobilePane("list"); }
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

  const customerProfile = active ? (
    <aside className="chat-profile" aria-label="ข้อมูลลูกค้า">
      <div className="chat-panel-heading"><h2>ข้อมูลลูกค้า</h2><span className="chat-channel line">LINE OA</span></div>
      <div className="chat-profile-person"><span className="chat-avatar">{name(active).slice(0,1)}</span><div><strong>{name(active)}</strong><small>ข้อมูลจาก LINE</small></div></div>
      <section className="chat-info-section"><small>บัญชีลูกค้า</small><p>LINE · {active.slice(-8)}</p>
        {!profileLoaded && <p className="chat-muted">กำลังโหลดชื่อจาก LINE</p>}
        {profileLoaded && !profiles[active] && <p className="chat-muted">LINE ไม่ส่งชื่อกลับมา</p>}
      </section>
      <section className="chat-info-section"><small>ช่องทางที่ติดต่อ</small><p>LINE OA · Synapse Test</p><span className={"chat-care-badge "+careFor(active)}>{careLabel(active)}</span></section>
      <section className="chat-info-section"><small>ข้อความล่าสุดที่โหลด</small><p>{thread.length ? displayTime(thread[thread.length-1].occurred_at) : "ยังไม่มี"}</p></section>
      <section className="chat-info-section"><small>ข้อมูลติดต่อ / บริษัท</small><p className="chat-muted">ยังไม่มีข้อมูลที่บันทึก</p></section>
      <section className="chat-info-section"><small>สรุปจาก AI</small><p className="chat-muted">ยังไม่เปิดการสรุปอัตโนมัติ</p></section>
      <section className="chat-info-section"><small>จัดการงาน</small><p className="chat-muted">ยังไม่ได้เชื่อมระบบงาน</p></section>
    </aside>
  ) : <aside className="chat-profile"><h2>ข้อมูลลูกค้า</h2><p className="chat-muted">เลือกลูกค้าเพื่อดูข้อมูล</p></aside>;
  const customerList = <div className="chat-inbox-items">{filtered.map(id => {
    const last = rows.find(m => m.line_user_id === id)!;
    return <button key={id} className="chat-inbox-item" aria-pressed={active === id} onClick={() => select(id)}>
      <span className="chat-avatar">{name(id).slice(0,1)}</span>
      <span className="chat-inbox-copy"><span className="chat-inbox-name">{name(id)}</span>
      <span className="chat-inbox-last">{displayText(last)}</span>
      <span className="chat-inbox-meta"><span className="chat-channel line">LINE OA</span><span className={"chat-care-badge "+careFor(id)}>{careLabel(id)}</span></span></span>
    </button>;
  })}{!filtered.length && <p className="chat-empty">{senders.length ? "ไม่พบรายการ" : "ยังไม่มีข้อความจริง"}</p>}</div>;

  return (
    <div className="customer-chat-workspace live-customer-chat">
      <header className="chat-workspace-heading">
        <div><h1>ลูกค้าและ Chat</h1><span className="chat-demo-label">Synapse Test · @381nncre</span></div>
        <button className="chat-text-button" disabled={loading} onClick={() => void refresh()}>{loading ? "กำลังโหลด…" : "↻ รีเฟรช"}</button>
      </header>
      <div className="chat-workspace-tabs">
        <nav aria-label="เมนูลูกค้าและ Chat"><button aria-pressed={view==="chat"} onClick={()=>openView("chat")}>Chat</button><button aria-pressed={view==="customers"} onClick={()=>openView("customers")}>ลูกค้า</button></nav>
        <div className="chat-totals"><span><strong>{senders.length}</strong> ลูกค้าในประวัติที่โหลด</span><span>{inbox?.configured ? "● LINE เชื่อมต่อแล้ว" : inbox ? "ยังไม่ได้เชื่อมต่อ" : "กำลังตรวจการเชื่อมต่อ"}</span></div>
      </div>
      {(error || notice) && <p className="chat-notice" role="status">{error || notice}</p>}
      {view==="customers" ? <OwnerCustomerRegistry/> : <div className={"chat-layout live-chat-layout"+(!profileOpen?" profile-hidden":"")} data-mobile-pane={mobilePane}>
        <aside className="chat-inbox" aria-label="กล่องข้อความ">
          <div className="chat-inbox-toolbar"><div className="chat-panel-heading"><h2>กล่องข้อความ</h2><span className="chat-tag">{filtered.length} รายการ</span></div>
            <input aria-label="ค้นหา Chat" placeholder="ค้นหาลูกค้า…" value={query} onChange={e=>setQuery(e.target.value)}/>
            <div className="chat-filter-row"><button aria-pressed={true} disabled>LINE OA</button><a className="chat-text-button" href="/admin/web-chat">Web Chat</a></div>
            <label className="chat-care-filter"><span>สถานะผู้ดูแล</span><select aria-label="กรองสถานะผู้ดูแล" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">ทั้งหมด</option><option value="human">แอดมินดูแล</option><option value="ai">AI ดูแล</option><option value="waiting">รอแอดมิน</option></select></label>
          </div>{customerList}
        </aside>
        <section className="chat-thread" aria-label="ห้อง Chat">
          <header className="chat-thread-heading">
            <button className="chat-mobile-back chat-text-button" onClick={()=>setMobilePane("list")}>‹ กล่องข้อความ</button>
            {active && <span className="chat-avatar">{name(active).slice(0,1)}</span>}
            <div className="chat-thread-name"><strong>{active ? name(active) : "เลือกห้อง Chat"}</strong><small>LINE OA</small></div>
            <button className="chat-profile-toggle" aria-pressed={profileOpen} onClick={()=>setProfileOpen(v=>!v)}>ข้อมูลลูกค้า</button>
            <button className="chat-profile-toggle-mobile chat-text-button" onClick={()=>{setProfileOpen(true);setMobilePane("profile")}}>ข้อมูลลูกค้า</button>
          </header>
          <div className="chat-thread-top"><span className="chat-channel line">LINE OA</span><div className="chat-thread-controls">
              <span className={"chat-care-badge "+(active?careFor(active):"human")}>{active?careLabel(active):"—"}</span>
              <button type="button" className="chat-ai-switch" role="switch" aria-checked={!!activeControl?.enabled}
                aria-label="AI Admin LINE OA" title="เปิดหรือปิดการตอบอัตโนมัติในห้องนี้" disabled={!active||changingControl||!inbox?.configured} onClick={()=>void toggleAi()}>
                <span>AI Admin</span><i aria-hidden="true"/><span>{activeControl?.enabled?"เปิด":"ปิด"}</span>
              </button>
              {active && activeControl?.enabled && careFor(active)!=="ai" && <button type="button" className="chat-text-button" disabled={changingControl} onClick={()=>void toggleAi(true)}>ให้ AI รับช่วงต่อ</button>}
            </div></div>
          <div ref={scrollRef} className="chat-message-area">
            {thread.map(m => <div key={m.line_message_id} className={"chat-message "+(m.from==="owner"||m.from==="ai"?"outgoing":"incoming")}>
              <div className="chat-message-author">{m.from==="owner"?"Owner":m.from==="ai"?"✦ AI Admin":active?name(active):"ลูกค้า"}</div>
              <p>{displayText(m)}{m.rich&&<><br/><a href={testCatalogUrl} target="_blank" rel="noreferrer">▣ การ์ดสินค้า · ดูแค็ตตาล็อก</a></>}</p><small>{displayTime(m.occurred_at)} {m.status && " · " + deliveryLabel[m.status]}</small>
              {m.from==="owner" && m.request_id && m.body && (m.status==="pending"||m.status==="unknown") &&
                <button className="chat-text-button" disabled={sending || !inbox?.configured}
                  onClick={()=>void send(m.line_user_id,m.body!,m.request_id!,false)}>ตรวจและส่งซ้ำรหัสเดิม</button>}
            </div>)}
            {!thread.length && <p className="chat-empty">ยังไม่มีข้อความในห้องนี้</p>}
          </div>
          <form className="chat-composer" onSubmit={e=>{e.preventDefault(); if(active)void send(active,draft.text,draft.requestId??crypto.randomUUID(),true)}}>
            <div className="chat-compose-top"><span>ตอบผ่าน LINE OA</span><button className="chat-text-button" type="button" disabled={!active} onClick={()=>{if(active)window.dispatchEvent(new CustomEvent("owner-assistant-draft-line",{detail:{id:active,label:name(active)}}))}}>✦ AI ช่วยร่าง</button></div>
            <div className="chat-compose-box"><textarea aria-label="พิมพ์ข้อความจริง" placeholder="พิมพ์ข้อความถึงลูกค้า…"
              value={draft.text} maxLength={5000} disabled={!active||sending||!!draft.requestId||!inbox?.configured}
              onChange={e=>{if(active)setDrafts(prev=>({...prev,[active]:{text:e.target.value}}))}}/>
              <button type="submit" className="pin-primary" disabled={!active||sending||!inbox?.configured||!draft.text.trim()}>{sending?"กำลังส่ง…":draft.requestId?"ส่งซ้ำรหัสเดิม":"ส่งข้อความ ↗"}</button></div>
            <small>ใช้โควตา LINE 1 ข้อความเมื่อส่งสำเร็จ · ไม่หัก AI Credit</small><div className="chat-compose-top"><button type="button" className="chat-text-button" disabled={!draft.text.trim()} onClick={async()=>{try{await navigator.clipboard.writeText(draft.text);setNotice("คัดลอกแล้ว · ส่งใน LINE OA ได้โดยไม่ใช้ Push")}catch{setNotice("คัดลอกไม่ได้ กรุณาเลือกข้อความเอง")}}}>คัดลอกข้อความ</button><a className="chat-text-button" href="https://chat.line.biz/account/@381nncre" target="_blank" rel="noopener noreferrer">เปิด LINE OA ↗</a></div><small>ข้อความที่ส่งจาก LINE OA โดยตรงอาจไม่ปรากฏในประวัติ Synapse</small>
          </form>
        </section>
        {profileOpen && <div className="chat-profile-wrap"><button className="chat-mobile-back chat-text-button" onClick={()=>setMobilePane("chat")}>‹ กลับ Chat</button>{customerProfile}</div>}
      </div>}
    </div>
  );
}
