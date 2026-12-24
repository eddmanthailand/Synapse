"use client";
import { useCallback, useEffect, useState } from "react";
type Amount = string | number;
type CreditData = {
  summary:{balance_microthb:Amount;held_microthb:Amount;review_count:Amount};
  ledger:{operation_id:string;kind:string;amount_microthb:Amount;created_at:string}[];
  usage:{request_id:string;feature:string;model:string;input_tokens:number|null;output_tokens:number|null;charged_microthb:Amount|null;status:string;created_at:string}[];
};
const features:Record<string,string>={chat_reply:"AI ตอบ Chat",chat_research:"AI ค้นข้อมูลอ้างอิง",chat_draft:"AI ร่างคำตอบ",chat_summary:"AI สรุป Chat",owner_assistant:"AI ผู้ช่วย",image:"สร้างภาพ"};
const kinds:Record<string,string>={subscription:"เครดิตสมาชิก",topup:"เติมเครดิต",adjustment:"ปรับยอด",test_allowance:"วงเงินทดสอบ (ไม่ใช่การเติมเงินจริง)",usage:"ใช้ AI"};
const statuses:Record<string,string>={reserved:"กันวงเงิน",review:"รอตรวจสอบ",settled:"บันทึกแล้ว",released:"คืนวงเงิน"};
const money=(micro:Amount)=>new Intl.NumberFormat("th-TH",{minimumFractionDigits:2,maximumFractionDigits:6}).format(Number(micro)/1000000);
const date=(time:string)=>new Date(time).toLocaleString("th-TH",{timeZone:"Asia/Bangkok",dateStyle:"short",timeStyle:"short"});
export default function OwnerAiCredit(){
  const [data,setData]=useState<CreditData|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[tab,setTab]=useState<"ledger"|"usage">("ledger");
  const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await fetch("/api/admin/ai-credit-test",{cache:"no-store"});if(!r.ok)throw Error();setData(await r.json());}catch{setData(null);setError("โหลดบัญชีเครดิตไม่ได้ กรุณาลองใหม่");}finally{setLoading(false)}},[]);
  useEffect(()=>{if(new URLSearchParams(location.search).get("tab")==="usage")setTab("usage");void load()},[load]);
  return <section className="customer-chat-workspace owner-credit-workspace">
    <header className="chat-workspace-heading"><div><h1>AI Credit</h1><span className="chat-demo-label">บัญชีทดสอบ Owner</span></div><button className="chat-text-button" disabled={loading} onClick={()=>void load()}>↻ รีเฟรช</button></header>
    {error?<p role="alert" className="chat-notice">{error}</p>:loading&&!data?<p className="chat-muted">กำลังโหลดบัญชีเครดิต…</p>:data&&<>
      <div className="credit-summary">
        <div><small>เครดิตรวม</small><strong>{money(data.summary.balance_microthb)} ฿</strong></div>
        <div><small>ยอดกันวงเงิน</small><strong>{money(data.summary.held_microthb)} ฿</strong></div>
        <div><small>เครดิตพร้อมใช้</small><strong>{money(Math.max(0,Number(data.summary.balance_microthb)-Number(data.summary.held_microthb)))} ฿</strong></div>
      </div>
      <p className="chat-notice">{Number(data.summary.review_count)>0?"มีรายการต้นทุนรอตรวจสอบ ระบบจะไม่เรียก AI เพิ่ม":"วงเงินสำหรับทดสอบ AI เท่านั้น · ยังไม่เปิดเติมเงินจริง · แยกจากโควตา LINE"}</p>
      <div className="chat-workspace-tabs"><nav aria-label="ประวัติเครดิต"><button aria-pressed={tab==="ledger"} onClick={()=>setTab("ledger")}>รายการเครดิต</button><button aria-pressed={tab==="usage"} onClick={()=>setTab("usage")}>การใช้ AI</button></nav><span className="chat-muted">100 รายการล่าสุด</span></div>
      <div className="credit-history">{tab==="ledger"?data.ledger.length?data.ledger.map(r=><div className="credit-row" key={r.operation_id}><div><strong>{kinds[r.kind]??r.kind}</strong><small>{date(r.created_at)}</small></div><strong>{Number(r.amount_microthb)>0?"+":""}{money(r.amount_microthb)} ฿</strong></div>):<p className="chat-empty">ยังไม่มีรายการเติมหรือใช้เครดิตจริง</p>:data.usage.length?data.usage.map(r=><div className="credit-row" key={r.request_id}><div><strong>{features[r.feature]??r.feature}</strong><small>{r.model} · {date(r.created_at)}</small><small>{r.input_tokens??0} in / {r.output_tokens??0} out</small></div><div><strong>{r.charged_microthb===null?"—":money(r.charged_microthb)+" ฿"}</strong><small>{statuses[r.status]??r.status}</small></div></div>):<p className="chat-empty">ยังไม่มีการใช้ AI จริง</p>}</div>
    </>}
  </section>
}
