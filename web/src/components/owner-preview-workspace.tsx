"use client";

import { useEffect,useRef,useState,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import ConfirmActionProvider from "@/components/confirm-action";
import WorkspaceSidebarToggle from "@/components/workspace-sidebar-toggle";
import BusinessCatalogWorkspace from "@/components/business-catalog-workspace";
import CustomerCatalogPreview from "@/components/customer-catalog-preview";
import BusinessSandbox from "@/components/business-sandbox";
import SynapseLogo, { SynapseMark } from "@/components/synapse-logo";

const navigation = [
  { label: "ภาพรวม", path: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" },
  { label: "ข้อมูลธุรกิจ", path: "M4 21V5h16v16 M2 21h20 M8 9h2 M14 9h2 M8 13h2 M14 13h2 M10 21v-4h4v4" },
  { label: "สินค้าและวัตถุดิบ", path: "M3 7l9-4 9 4v11l-9 4-9-4z M3 7l9 4 9-4 M12 11v11 M7 5l10 4" },
  { label: "แค็ตตาล็อกสินค้า", path: "M4 10v11h16V10 M3 10l2-6h14l2 6z M9 21v-7h6v7" },
  { label: "ลูกค้าและบทสนทนา", path: "M4 5h16v13H9l-5 4z M8 10h8 M8 14h5" },
  { label: "รายการงานและใบเสนอราคา", path: "M6 3h8l4 4v14H6z M14 3v5h5 M9 12h6 M9 16h6" },
  { label: "ติดตามหลังการขาย", path: "M3 12a9 9 0 1 0 3-7 M3 3v6h6 M12 7v5l4 2" },
  { label: "การเชื่อมต่อ", path: "M9 3v5 M15 3v5 M7 8h10v3a5 5 0 0 1-10 0z M12 16v5" },
  { label: "AI Credit", path: "M13 2L5 14h6l-1 8 9-12h-6z" },
  { label: "แพ็กสมาชิกและการชำระเงิน", path: "M3 5h18v14H3z M3 10h18 M7 15h4" },
  { label: "พนักงานและสิทธิ์", path: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 5a3 3 0 0 1 0 6 M21 21v-2a4 4 0 0 0-3-4" },
];

function MenuIcon({ path }: { path: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

type FloatingPosition={x:number;y:number};
function FloatingOwnerAssistant({screen,onClose}:{screen:"profile"|"catalog"|"showcase";onClose:()=>void}){
  const panel=useRef<HTMLElement>(null);
  const drag=useRef<{pointer:number;dx:number;dy:number}|null>(null);
  const [position,setPosition]=useState<FloatingPosition|null>(null),[minimized,setMinimized]=useState(false);
  function clamp(x:number,y:number){
    const bounds=panel.current?.getBoundingClientRect();
    return {x:Math.max(8,Math.min(x,window.innerWidth-(bounds?.width??340)-8)),y:Math.max(8,Math.min(y,window.innerHeight-(bounds?.height??420)-8))};
  }
  useEffect(()=>{
    const repair=()=>{const bounds=panel.current?.getBoundingClientRect();if(bounds)setPosition(old=>old?clamp(old.x,old.y):null)};
    const observer=new ResizeObserver(repair);if(panel.current)observer.observe(panel.current);
    window.addEventListener("resize",repair);return()=>{observer.disconnect();window.removeEventListener("resize",repair)};
  },[]);
  function startDrag(event:ReactPointerEvent<HTMLButtonElement>){
    if(event.button!==0)return;
    const bounds=panel.current?.getBoundingClientRect();if(!bounds)return;
    drag.current={pointer:event.pointerId,dx:event.clientX-bounds.left,dy:event.clientY-bounds.top};
    event.currentTarget.setPointerCapture(event.pointerId);
    setPosition(clamp(bounds.left,bounds.top));
  }
  function moveDrag(event:ReactPointerEvent<HTMLButtonElement>){
    if(drag.current?.pointer===event.pointerId)setPosition(clamp(event.clientX-drag.current.dx,event.clientY-drag.current.dy));
  }
  function stopDrag(){drag.current=null}
  function moveKeys(event:ReactKeyboardEvent<HTMLButtonElement>){
    const step=event.shiftKey?60:20;
    const delta:Record<string,[number,number]>={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
    if(!delta[event.key])return;
    event.preventDefault();const bounds=panel.current?.getBoundingClientRect();if(bounds)setPosition(clamp(bounds.left+delta[event.key][0],bounds.top+delta[event.key][1]));
  }
  return <aside ref={panel} className={"admin-assistant-panel owner-floating-assistant"+(minimized?" is-minimized":"")} aria-label="AI ผู้ช่วย Owner" style={position?{left:position.x,top:position.y,right:"auto",bottom:"auto"}:undefined}>
    <header className="admin-assistant-header">
      <button type="button" className="owner-assistant-drag" aria-label="ลากย้าย AI ผู้ช่วย (ใช้ปุ่มลูกศรได้)" title="ลากเพื่อย้ายตำแหน่ง" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag} onKeyDown={moveKeys}><span aria-hidden="true" className="owner-assistant-grip">⠿</span><span>✦ AI ผู้ช่วย</span></button>
      <div className="admin-assistant-controls"><button type="button" aria-label={minimized?"ขยาย AI ผู้ช่วย":"ย่อ AI ผู้ช่วย"} aria-expanded={!minimized} className="assistant-icon-button" onClick={()=>setMinimized(v=>!v)}>{minimized?"▢":"−"}</button><button type="button" aria-label="ปิด AI ผู้ช่วย" className="assistant-icon-button" onClick={onClose}>×</button></div>
    </header>
    <div className="admin-assistant-body" hidden={minimized}><div className="admin-assistant-scope">ขอบเขต: {screen==="catalog"?"สินค้าและวัตถุดิบ":screen==="showcase"?"แค็ตตาล็อกสินค้า":"ข้อมูลธุรกิจ"}</div><div className="admin-assistant-intro"><span className="admin-assistant-mark" aria-hidden="true">S</span><h3>ผู้ช่วยในการตั้งค่าร้าน</h3><p>{screen==="catalog"?"ช่วยแนะนำการสร้างสินค้า ไซซ์ สเปกวัตถุดิบ งานตกแต่ง และตรวจเงื่อนไขราคา":screen==="showcase"?"ช่วยแนะนำข้อความแค็ตตาล็อก":"ช่วยตรวจข้อมูลธุรกิจตามแม่แบบ"}</p></div><div className="admin-assistant-notice" role="status"><strong>พื้นที่ทดสอบผู้ช่วย</strong><span>ยังไม่เชื่อมโมเดลจริงและไม่แก้ไขข้อมูลอัตโนมัติ</span></div></div>
  </aside>
}

export default function OwnerPreviewWorkspace({screen="profile"}:{screen?:"profile"|"catalog"|"showcase"}) {
  const [manualCollapsed,setCollapsed]=useState(false);
  const [assistantOpen,setAssistantOpen]=useState(false),[colorOpen,setColorOpen]=useState(false);
  const [productEditing,setProductEditing]=useState(false),[productOverride,setProductOverride]=useState<boolean|null>(null);
  const collapsed=colorOpen||(productEditing?(productOverride??true):manualCollapsed);
  const shellRef=useRef<HTMLDivElement>(null),topbarRef=useRef<HTMLElement>(null);
  useEffect(()=>{
    const shell=shellRef.current,bar=topbarRef.current;
    if(!shell||!bar)return;
    const sync=()=>shell.style.setProperty("--owner-topbar-height",bar.offsetHeight+"px");
    sync();const resize=new ResizeObserver(sync);resize.observe(bar);return()=>resize.disconnect();
  },[]);
  useEffect(()=>{
    const listener=(event:Event)=>{const open=(event as CustomEvent<boolean>).detail;setColorOpen(open);if(open){setAssistantOpen(false)}};
    const productListener=(event:Event)=>{setProductEditing((event as CustomEvent<boolean>).detail);setProductOverride(null)};
    window.addEventListener("owner-color-helper",listener);window.addEventListener("owner-product-editing",productListener);
    return()=>{window.removeEventListener("owner-color-helper",listener);window.removeEventListener("owner-product-editing",productListener)};

  },[]);
  function toggleAssistant(){if(colorOpen){window.dispatchEvent(new Event("owner-color-helper-close"));return;}setAssistantOpen(open=>!open);}

  return (
    <ConfirmActionProvider><div ref={shellRef} className={`workspace-shell owner-preview-shell${collapsed ? " is-sidebar-collapsed" : ""}`}>
      <aside id="owner-preview-sidebar" className="workspace-sidebar owner-preview-sidebar">
        <WorkspaceSidebarToggle collapsed={collapsed} disabled={colorOpen} controls="owner-preview-sidebar" onToggle={()=>productEditing?setProductOverride(!collapsed):setCollapsed(v=>!v)}/>
        <div className="workspace-brand">{collapsed ? <SynapseMark className="owner-preview-compact-logo"/> : <SynapseLogo />}</div>
        {!collapsed && <p className="workspace-label">พื้นที่ทดสอบ OWNER</p>}
        <nav className="workspace-nav" aria-label="เมนู Owner">
          {navigation.map(({label, path}) => {
            const content = <><MenuIcon path={path}/><span className="owner-preview-menu-label">{label}</span></>;
            const tooltip = collapsed ? label : undefined;
            const href=label==="ข้อมูลธุรกิจ"?"/admin/business-form-preview":label==="สินค้าและวัตถุดิบ"?"/admin/business-catalog-preview":label==="แค็ตตาล็อกสินค้า"?"/admin/business-showcase-preview":null;
            const current=screen==="profile"?label==="ข้อมูลธุรกิจ":screen==="catalog"?label==="สินค้าและวัตถุดิบ":label==="แค็ตตาล็อกสินค้า";
            return href ? (
              <Link aria-label={label} aria-current={current?"page":undefined} title={tooltip} className={"workspace-nav-link"+(current?" owner-preview-current":"")} href={href} key={label}>{content}</Link>
            ) : (
              <span aria-label={label} aria-disabled="true" className="workspace-nav-link is-unavailable" key={label} title={tooltip ?? "เมนูนี้ยังไม่เปิดใช้งาน"}>{content}</span>
            );
          })}
        </nav>
      </aside>
      <div className="workspace-main admin-workspace-main">
        <header ref={topbarRef} className="workspace-topbar owner-preview-topbar">
          <div className="owner-preview-topbar-start"><span className="workspace-topbar-title">พื้นที่ทดสอบ Owner</span></div>
          <div className="admin-topbar-actions"><button type="button" className={"assistant-launcher"+(assistantOpen||colorOpen?" is-active":"")} aria-expanded={assistantOpen||colorOpen} onClick={toggleAssistant}><span aria-hidden="true">✦</span> AI ผู้ช่วย</button><Link href="/admin/business-forms">กลับ Super Admin</Link></div>
        </header>
        <div className="admin-workspace-row"><main className="workspace-content admin-workspace-content">{screen==="profile"?<BusinessSandbox />:screen==="catalog"?<BusinessCatalogWorkspace/>:<CustomerCatalogPreview/>}</main>
        {assistantOpen&&<FloatingOwnerAssistant screen={screen} onClose={()=>setAssistantOpen(false)}/>}</div>
      </div>
    </div></ConfirmActionProvider>
  );
}
