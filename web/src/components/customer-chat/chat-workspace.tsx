"use client";
import { useEffect, useRef, useState } from "react";
import { LineTestInbox } from "./line-test-inbox";
import {
  demoCustomers,
  channelLabel,
  type Channel,
  type DemoCustomer,
  type ChatMessage,
} from "./fixtures";

type Filter = "all" | Channel;
type View = "chat" | "customers";
type CareStatus = "ai" | "human" | "waiting";
const careLabels: Record<CareStatus, string> = { ai: "AI ดูแล", human: "แอดมินดูแล", waiting: "รอแอดมิน" };
function ChannelBadge({ channel }: { channel: Channel }) {
  return (
    <span className={"chat-channel " + channel}>
      <i aria-hidden="true">{channel === "line" ? "L" : "◎"}</i>
      {channelLabel(channel)}
    </span>
  );
}
function Avatar({ customer }: { customer: DemoCustomer }) {
  return (
    <span className="chat-avatar" aria-hidden="true">
      {customer.initials}
    </span>
  );
}
function Profile({
  customer,
  onChange,
}: {
  customer: DemoCustomer;
  onChange: (next: DemoCustomer) => void;
}) {
  const [editing, setEditing] = useState(false),
    [name, setName] = useState(customer.name),
    [company, setCompany] = useState(customer.company),
    [contact, setContact] = useState(customer.contact);
  return (
    <aside className="chat-profile" aria-label="ข้อมูลลูกค้า">
      <div className="chat-panel-heading">
        <h2>ข้อมูลลูกค้า</h2>
        <button
          className="chat-text-button"
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? "ยกเลิก" : "แก้ไข"}
        </button>
      </div>
      <div className="chat-profile-person">
        <Avatar customer={customer} />
        <div>
          <strong>{customer.name}</strong>
          <small>{customer.company}</small>
        </div>
      </div>
      {editing ? (
        <form
          className="chat-profile-form"
          onSubmit={(e) => {
            e.preventDefault();
            onChange({ ...customer, name, company, contact });
            setEditing(false);
          }}
        >
          <label>
            ชื่อลูกค้า
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>
          <label>
            บริษัท / ร้าน
            <input
              value={company}
              onChange={(e) => setCompany(e.target.value)}
            />
          </label>
          <label>
            ข้อมูลติดต่อ
            <input
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          </label>
          <button className="pin-primary">บันทึกตัวอย่าง</button>
        </form>
      ) : (
        <div className="chat-info-section">
          <small>ช่องทางติดต่อ</small>
          <p>{customer.contact}</p>
          <div className="chat-badges">
            {customer.channels.map((ch) => (
              <ChannelBadge key={ch} channel={ch} />
            ))}
          </div>
          <p className="chat-identity">
            {customer.verified
              ? "✓ ยืนยันการเชื่อมโปรไฟล์แล้ว"
              : customer.channels.length
                ? "ยังไม่ได้ยืนยันตัวตน"
                : "ยังไม่มีบทสนทนา"}
          </p>
          <small>Tag</small>
          <div className="chat-badges">
            {customer.tags.map((t) => (
              <span className="chat-tag" key={t}>
                {t}
              </span>
            ))}
          </div>
        </div>
      )}
      <section className="chat-ai-summary">
        <div className="chat-panel-heading">
          <h3>✦ สรุปจาก AI</h3>
          <span>จำลอง</span>
        </div>
        <p>{customer.summary}</p>
        <small>ความต้องการ</small>
        <p>{customer.needs}</p>
        <small>ขั้นตอนถัดไป</small>
        <p>{customer.next}</p>
      </section>
      <section className="chat-info-section">
        <div className="chat-panel-heading">
          <h3>รายการงาน</h3>
          <span className="chat-tag">0</span>
        </div>
        <p className="chat-muted">ยังไม่มีงานที่ผูกกับลูกค้า</p>
        <button className="chat-text-button" disabled>
          สร้างรายการงาน · เร็ว ๆ นี้
        </button>
      </section>
    </aside>
  );
}
export default function CustomerChatWorkspace() {
  const [liveTest, setLiveTest] = useState(false);
  const [customers, setCustomers] = useState(demoCustomers),
    [view, setView] = useState<View>("chat"),
    [filter, setFilter] = useState<Filter>("all"),
    [search, setSearch] = useState(""),
    [careFilter,setCareFilter]=useState<"all"|CareStatus>("all"),
    [selectedId, setSelectedId] = useState("demo-01"),
    [timeline, setTimeline] = useState<Filter>("all"),
    [replyChannel, setReplyChannel] = useState<Channel>("line"),
    [drafts, setDrafts] = useState<Record<string, string>>({}),
    [aiOverrides, setAiOverrides] = useState<Record<string, boolean>>({}),
    [humanUntil,setHumanUntil]=useState<Record<string,number>>({}),
    [now,setNow]=useState(()=>Date.now()),
    [profileOpen, setProfileOpen] = useState(true),
    [mobilePane, setMobilePane] = useState<"list" | "chat" | "profile">("chat"),
    [notice, setNotice] = useState("");
  const customer = customers.find((c) => c.id === selectedId) ?? customers[0],
    draftKey = customer.id + ":" + replyChannel,
    draft = drafts[draftKey] ?? "",
    aiEnabled = aiOverrides[draftKey] ?? true;
  function careStatus(c:DemoCustomer,channel:Channel):CareStatus {
    if(c.waiting && c.lastChannel===channel)return "waiting";
    const key=c.id+":"+channel;
    return aiOverrides[key]===false || (humanUntil[key]??0)>now ? "human" : "ai";
  }
  const currentCare=careStatus(customer,replyChannel);
  function matchingChannel(c:DemoCustomer):Channel|undefined {
    const channels=filter==="all"?[c.lastChannel,...c.channels.filter(ch=>ch!==c.lastChannel)]:[filter];
    return channels.find(ch=>c.channels.includes(ch)&&(careFilter==="all"||careStatus(c,ch)===careFilter));
  }

  useEffect(()=>{const interval=window.setInterval(()=>setNow(Date.now()),15000);return()=>window.clearInterval(interval)},[]);

  const filtered = customers.filter(
    (c) =>
      (view === "customers" || c.messages.length > 0) &&
      (filter === "all" || c.channels.includes(filter)) &&
      (view==="customers" || !!matchingChannel(c)) &&
      [c.name, c.company, c.last, ...c.tags]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const thread = customer.messages.filter(
    (m) => timeline === "all" || m.channel === timeline,
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current)
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [customer.id, timeline, thread.length]);
  function select(c: DemoCustomer) {
    setSelectedId(c.id);
    setTimeline("all");
    setReplyChannel(view==="chat"?matchingChannel(c)??c.lastChannel:c.lastChannel);
    setMobilePane("chat");
    setNotice("");
    setCustomers((old) =>
      old.map((x) => (x.id === c.id ? { ...x, unread: 0 } : x)),
    );
  }
  function update(next: DemoCustomer) {
    setCustomers((old) => old.map((x) => (x.id === next.id ? next : x)));
    setNotice("บันทึกข้อมูลตัวอย่างแล้ว");
  }
  function setDraft(value: string) {
    setDrafts((old) => ({ ...old, [draftKey]: value }));
  }
  function send() {
    if (!draft.trim() || !customer.channels.includes(replyChannel)) return;
    const m: ChatMessage = {
      id: crypto.randomUUID(),
      channel: replyChannel,
      from: "owner",
      text: draft.trim(),
      time: "ตอนนี้",
    };
    update({
      ...customer,
      messages: [...customer.messages, m],
      waiting: false,
      last: m.text,
      time: m.time,
      lastChannel: replyChannel,
    });
    setHumanUntil(prev=>({...prev,[draftKey]:Date.now()+10*60*1000}));
    setNow(Date.now());
    setDraft("");
    setNotice("ส่งใน Mockup เท่านั้น · ไม่ได้ส่งข้อความจริง");
  }
  function openView(next: View) {
    setView(next);
    setFilter("all");
    setCareFilter("all");
    setSearch("");
    setMobilePane(next === "chat" ? "chat" : "list");
  }
  if (liveTest) return <LineTestInbox onBack={() => setLiveTest(false)} />;
  return (
    <div className="customer-chat-workspace">
      <header className="chat-workspace-heading">
        <div>
          <h1>ลูกค้าและ Chat</h1>
          <span className="chat-demo-label">Mockup · ข้อมูลจำลอง</span>
        </div>
        <span className="chat-demo-status">
          <i /> ยังไม่เชื่อม LINE OA หรือ AI จริง
        </span>
        <button className="chat-text-button" onClick={() => setLiveTest(true)}>LINE OA ทดสอบจริง</button>
      </header>
      <div className="chat-workspace-tabs">
        <nav aria-label="เมนูลูกค้าและ Chat">
          <button
            aria-pressed={view === "chat"}
            onClick={() => openView("chat")}
          >
            Chat <span>{customers.filter((c) => c.unread > 0).length}</span>
          </button>
          <button
            aria-pressed={view === "customers"}
            onClick={() => openView("customers")}
          >
            ลูกค้า
          </button>
        </nav>
        <div className="chat-totals">
          <span>
            <strong>{customers.filter((c) => c.waiting).length}</strong>{" "}
            รอแอดมิน
          </span>
          <span>
            <strong>{customers.length}</strong> ลูกค้า
          </span>
        </div>
      </div>
      {notice && (
        <p className="chat-notice" role="status">
          {notice}
        </p>
      )}
      {view === "chat" ? (
        <div
          className={"chat-layout" + (!profileOpen ? " profile-hidden" : "")}
          data-mobile-pane={mobilePane}
        >
          <aside className="chat-inbox" aria-label="กล่องข้อความ">
            <div className="chat-inbox-toolbar">
              <div className="chat-panel-heading">
                <h2>กล่องข้อความ</h2>
                <span className="chat-tag">{filtered.length} รายการ</span>
              </div>
              <input
                aria-label="ค้นหา Chat"
                placeholder="ค้นหาลูกค้า…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="chat-filter-row">
                {(["all", "web", "line"] as Filter[]).map((ch) => (
                  <button
                    key={ch}
                    aria-pressed={filter === ch}
                    onClick={() => setFilter(ch)}
                  >
                    {ch === "all" ? "ทั้งหมด" : channelLabel(ch)}
                  </button>
                ))}
              </div>
              <label className="chat-care-filter">
                <span>สถานะผู้ดูแล</span>
                <select aria-label="กรองสถานะผู้ดูแล" value={careFilter} onChange={e=>setCareFilter(e.target.value as "all"|CareStatus)}>
                  <option value="all">ทั้งหมด</option>
                  <option value="ai">AI ดูแล</option>
                  <option value="human">แอดมินดูแล</option>
                  <option value="waiting">รอแอดมิน</option>
                </select>
              </label>
            </div>
            <div className="chat-inbox-items">
              {filtered.map((c) => (
                <button
                  key={c.id}
                  className="chat-inbox-item"
                  aria-pressed={customer.id === c.id}
                  onClick={() => select(c)}
                >
                  <Avatar customer={c} />
                  <span className="chat-inbox-copy">
                    <span className="chat-inbox-name">
                      {c.name}
                      <small>{c.time}</small>
                    </span>
                    <span className="chat-inbox-last">{c.last}</span>
                    <span className="chat-inbox-meta">
                      <ChannelBadge channel={matchingChannel(c)??c.lastChannel} />
                      <span className={"chat-care-badge "+careStatus(c,matchingChannel(c)??c.lastChannel)}>{careLabels[careStatus(c,matchingChannel(c)??c.lastChannel)]}</span>
                    </span>
                  </span>
                  {c.unread > 0 && (
                    <span className="chat-unread">{c.unread}</span>
                  )}
                </button>
              ))}
              {!filtered.length && (
                <p className="chat-muted chat-empty">ไม่พบ Chat</p>
              )}
            </div>
          </aside>
          <section className="chat-thread" aria-label="ห้อง Chat">
            <header className="chat-thread-heading">
              <button
                className="chat-mobile-back chat-text-button"
                onClick={() => setMobilePane("list")}
              >
                ‹ กล่องข้อความ
              </button>
              <Avatar customer={customer} />
              <div className="chat-thread-name">
                <strong>{customer.name}</strong>
                <small>{customer.company}</small>
              </div>
              <button
                className="chat-profile-toggle"
                aria-pressed={profileOpen}
                onClick={() => setProfileOpen((v) => !v)}
              >
                ข้อมูลลูกค้า
              </button>
              <button
                className="chat-profile-toggle-mobile chat-text-button"
                onClick={() => {
                  setProfileOpen(true);
                  setMobilePane("profile");
                }}
              >
                ข้อมูลลูกค้า
              </button>
            </header>
            <div className="chat-thread-top">
              <div className="chat-thread-tabs">
                <button
                  aria-pressed={timeline === "all"}
                  onClick={() => setTimeline("all")}
                >
                  รวมประวัติ
                </button>
                {customer.channels.map((ch) => (
                  <button
                    key={ch}
                    aria-pressed={timeline === ch}
                    onClick={() => {
                      setTimeline(ch);
                      setReplyChannel(ch);
                    }}
                  >
                    {channelLabel(ch)}
                  </button>
                ))}
              </div>
              <div className="chat-thread-controls">
                <span className={"chat-care-badge "+currentCare}>● {careLabels[currentCare]}</span>
                {customer.channels.includes(replyChannel) && (
                  <button type="button" role="switch"
                    className="chat-ai-switch"
                    aria-label={"AI Admin " + channelLabel(replyChannel)}
                    aria-checked={aiEnabled}
                    title={aiEnabled ? "ให้ AI กลับมารับช่วงได้เมื่อแอดมินหยุดตอบ" : "ปิดการตอบอัตโนมัติ แต่ยังบันทึกประวัติ"}
                    onClick={() => {
                      const next = !aiEnabled;
                      setAiOverrides(prev => ({ ...prev, [draftKey]: next }));
                      if(next)setHumanUntil(prev=>({...prev,[draftKey]:0}));
                      setNotice("");
                    }}
                  >
                    <span>AI Admin <small>{channelLabel(replyChannel)}</small></span>
                    <i aria-hidden="true" />
                    <span className="chat-ai-state">{aiEnabled ? "เปิด" : "ปิด"}</span>
                  </button>
                )}
              </div>
            </div>
            <div ref={scrollRef} className="chat-message-area">
              <div className="chat-date">วันนี้</div>
              {thread.map((m) =>
                m.from === "system" ? (
                  <div key={m.id} className="chat-system-message">
                    <span>↗ {m.text}</span>
                    <small>{m.time}</small>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={
                      "chat-message " +
                      (m.from === "customer" ? "incoming" : "outgoing")
                    }
                  >
                    <div className="chat-message-author">
                      {m.from === "customer"
                        ? customer.name
                        : m.from === "ai"
                          ? "✦ AI Admin"
                          : "Owner"}
                      <ChannelBadge channel={m.channel} />
                    </div>
                    <p>{m.text}</p>
                    <small>{m.time}</small>
                  </div>
                ),
              )}
              {!thread.length && (
                <div className="chat-empty">ยังไม่มีข้อความในช่องทางนี้</div>
              )}
            </div>
            <div className="chat-composer">
              <div className="chat-compose-top">
                <label>
                  ตอบผ่าน{" "}
                  <select
                    aria-label="ช่องทางตอบกลับ"
                    value={replyChannel}
                    onChange={(e) => setReplyChannel(e.target.value as Channel)}
                  >
                    {customer.channels.map((ch) => (
                      <option key={ch} value={ch}>
                        {channelLabel(ch)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="chat-text-button"
                  disabled={!customer.channels.length}
                  onClick={() =>
                    setDraft(
                      "รับทราบรายละเอียดแล้วค่ะ ทางร้านจะตรวจสอบและประเมินราคาให้โดยเร็วค่ะ",
                    )
                  }
                >
                  ✦ ให้ AI ช่วยร่าง
                </button>
              </div>
              <div className="chat-compose-box">
                <textarea
                  aria-label="พิมพ์ข้อความ"
                  placeholder="พิมพ์ข้อความถึงลูกค้า…"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  className="pin-primary"
                  disabled={
                    !draft.trim() || !customer.channels.includes(replyChannel)
                  }
                  onClick={send}
                >
                  ส่ง ↗
                </button>
              </div>
              <small>การส่งข้อความเป็นการจำลองเท่านั้น</small>
            </div>
          </section>
          {profileOpen && (
            <div className="chat-profile-wrap">
              <button
                className="chat-mobile-back chat-text-button"
                onClick={() => setMobilePane("chat")}
              >
                ‹ กลับ Chat
              </button>
              <Profile
                key={customer.id}
                customer={customer}
                onChange={update}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="chat-crm-layout">
          <section className="chat-crm-list">
            <div className="chat-panel-heading">
              <h2>รายชื่อลูกค้า</h2>
              <span className="chat-tag">{filtered.length} ราย</span>
            </div>
            <input
              aria-label="ค้นหาลูกค้า"
              placeholder="ค้นหาชื่อ บริษัท หรือ Tag"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="chat-crm-table">
              <div className="chat-crm-row chat-crm-head">
                <span>ลูกค้า</span>
                <span>ช่องทาง</span>
                <span>Tag</span>
                <span>ล่าสุด</span>
              </div>
              {filtered.map((c) => (
                <button
                  key={c.id}
                  className="chat-crm-row"
                  aria-pressed={customer.id === c.id}
                  onClick={() => select(c)}
                >
                  <span className="chat-crm-name">
                    <Avatar customer={c} />
                    <span>
                      <strong>{c.name}</strong>
                      <small>{c.company}</small>
                    </span>
                  </span>
                  <span className="chat-badges">
                    {c.channels.map((ch) => (
                      <ChannelBadge key={ch} channel={ch} />
                    ))}
                    {!c.channels.length && <small>ไม่มี Chat</small>}
                  </span>
                  <span className="chat-badges">
                    {c.tags.map((t) => (
                      <span className="chat-tag" key={t}>
                        {t}
                      </span>
                    ))}
                  </span>
                  <small>{c.time}</small>
                </button>
              ))}
            </div>
          </section>
          <div>
            <Profile key={customer.id} customer={customer} onChange={update} />
            <button
              className="pin-primary chat-open-thread"
              onClick={() => {
                openView("chat");
                select(customer);
              }}
              disabled={!customer.messages.length}
            >
              เปิด Chat ของลูกค้า
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
