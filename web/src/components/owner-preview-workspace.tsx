"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {ownerRouteForLabel,ownerCapabilities,ownerScreenForPath,type OwnerScreen} from "@/lib/owner-capabilities";
import FloatingOwnerAssistant from "@/components/floating-owner-assistant";
import ConfirmActionProvider from "@/components/confirm-action";
import WorkspaceSidebarToggle from "@/components/workspace-sidebar-toggle";
import {useMobileWorkspaceMenu,MobileWorkspaceMenuButton,MobileWorkspaceBackdrop} from "@/components/workspace-mobile-menu";
import BusinessCatalogWorkspace from "@/components/business-catalog-workspace";
import CustomerCatalogPreview from "@/components/customer-catalog-preview";
import { LineTestInbox } from "@/components/customer-chat/line-test-inbox";
import OwnerJobsWorkspace from "@/components/owner-jobs-workspace";
import OwnerStaffWorkspace from "@/components/owner-staff-workspace";
import OwnerWebChatWorkspace from "@/components/owner-web-chat-workspace";
import OwnerChatAlerts from "@/components/owner-chat-alerts";
import OwnerStorageMeter from "@/components/owner-storage-meter";
import {businessTypes} from "@/lib/business-form-blueprint";
import OwnerAiCredit from "@/components/owner-ai-credit";
import BusinessSandbox from "@/components/business-sandbox";
import SynapseLogo, { SynapseMark } from "@/components/synapse-logo";

export const ownerPreviewNavigation = [
  {
    label: "ภาพรวม",
    path: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  },
  {
    label: "ข้อมูลธุรกิจ",
    path: "M4 21V5h16v16 M2 21h20 M8 9h2 M14 9h2 M8 13h2 M14 13h2 M10 21v-4h4v4",
  },
  {
    label: "สินค้าและวัตถุดิบ",
    path: "M3 7l9-4 9 4v11l-9 4-9-4z M3 7l9 4 9-4 M12 11v11 M7 5l10 4",
  },
  {
    label: "แค็ตตาล็อกสินค้า",
    path: "M4 10v11h16V10 M3 10l2-6h14l2 6z M9 21v-7h6v7",
  },
  { label: "ลูกค้าและ Chat", path: "M4 5h16v13H9l-5 4z M8 10h8 M8 14h5" },
  {
    label: "จัดการงาน",
    path: "M6 3h8l4 4v14H6z M14 3v5h5 M9 12h6 M9 16h6",
  },
  {
    label: "ติดตามหลังการขาย",
    path: "M3 12a9 9 0 1 0 3-7 M3 3v6h6 M12 7v5l4 2",
  },
  {
    label: "การเชื่อมต่อ",
    path: "M9 3v5 M15 3v5 M7 8h10v3a5 5 0 0 1-10 0z M12 16v5",
  },
  { label: "AI Credit", path: "M13 2L5 14h6l-1 8 9-12h-6z" },
  { label: "แพ็กสมาชิกและการชำระเงิน", path: "M3 5h18v14H3z M3 10h18 M7 15h4" },
  {
    label: "พนักงานและสิทธิ์",
    path: "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 5a3 3 0 0 1 0 6 M21 21v-2a4 4 0 0 0-3-4",
  },
];

function MenuIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

export default function OwnerPreviewWorkspace({
  screen: initialScreen = "profile",
  formKey = "make-to-order",
}: {
  screen?: "profile" | "catalog" | "showcase" | "customers" | "credits" | "jobs" | "webchat" | "staff";
  formKey?: string;
}) {
  const [screen,setScreen]=useState<OwnerScreen>(initialScreen);
  const [pageRevision,setPageRevision]=useState(0);
  function navigateFromAssistant(path:string){
    const target=ownerScreenForPath(path,location.origin);if(!target)return false;
    const url=new URL(path,location.origin);
    if(url.pathname===location.pathname&&url.search===location.search&&url.hash===location.hash&&target===screen)return true;
    if(!window.dispatchEvent(new Event("owner-assistant-route-guard",{cancelable:true}))){window.dispatchEvent(new Event("owner-assistant-navigation-blocked"));return true;}
    window.history.pushState(null,"",url.pathname+url.search+url.hash);setScreen(target);setPageRevision(x=>x+1);return true;
  }
  useEffect(()=>{const pop=()=>{const target=ownerScreenForPath(location.href,location.origin);if(target){setScreen(target);setPageRevision(x=>x+1)}};window.addEventListener("popstate",pop);return()=>window.removeEventListener("popstate",pop)},[]);
  const formName=businessTypes.find(form=>form.key===formKey)?.label;
  const previewTitle="พื้นที่ทดสอบฟอร์มธุรกิจ"+(formName?": "+formName:"");
  const [manualCollapsed, setCollapsed] = useState(screen === "customers" || screen === "webchat");
  const [draftRoom,setDraftRoom]=useState<{id:string;label:string}|null>(null);
  const mobileMenu=useMobileWorkspaceMenu();
  const [assistantOpen, setAssistantOpen] = useState(false),
    [colorOpen, setColorOpen] = useState(false);
  const [productEditing, setProductEditing] = useState(false),
    [productOverride, setProductOverride] = useState<boolean | null>(null);
  useEffect(()=>{if(sessionStorage.getItem("synapse-keep-assistant")==="1"){sessionStorage.removeItem("synapse-keep-assistant");setAssistantOpen(true);}},[]);
  useEffect(()=>{const handle=(e:Event)=>{setDraftRoom((e as CustomEvent<{id:string;label:string}>).detail);setAssistantOpen(true)};window.addEventListener("owner-assistant-draft-line",handle);return()=>window.removeEventListener("owner-assistant-draft-line",handle)},[]);
  useEffect(()=>{const open=()=>{setDraftRoom(null);setAssistantOpen(true)};window.addEventListener("owner-assistant-open-job",open);return()=>window.removeEventListener("owner-assistant-open-job",open)},[]);
  const collapsed =
    colorOpen || (productEditing ? (productOverride ?? true) : manualCollapsed);
  const shellRef = useRef<HTMLDivElement>(null),
    topbarRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const shell = shellRef.current,
      bar = topbarRef.current;
    if (!shell || !bar) return;
    const sync = () =>
      shell.style.setProperty("--owner-topbar-height", bar.offsetHeight + "px");
    sync();
    const resize = new ResizeObserver(sync);
    resize.observe(bar);
    return () => resize.disconnect();
  }, []);
  useEffect(() => {
    const listener = (event: Event) => {
      const open = (event as CustomEvent<boolean>).detail;
      setColorOpen(open);
      if (open) {
        setAssistantOpen(false);
      }
    };
    const productListener = (event: Event) => {
      setProductEditing((event as CustomEvent<boolean>).detail);
      setProductOverride(null);
    };
    window.addEventListener("owner-color-helper", listener);
    window.addEventListener("owner-product-editing", productListener);
    return () => {
      window.removeEventListener("owner-color-helper", listener);
      window.removeEventListener("owner-product-editing", productListener);
    };
  }, []);
  function toggleAssistant() {
    if (colorOpen) {
      window.dispatchEvent(new Event("owner-color-helper-close"));
      return;
    }
    setAssistantOpen((open) => !open);
  }

  return (
    <ConfirmActionProvider>
      <div
        ref={shellRef}
        className={`workspace-shell owner-preview-shell${collapsed ? " is-sidebar-collapsed" : ""}${mobileMenu.open?" is-mobile-nav-open":""}`}
      >
        <MobileWorkspaceBackdrop menu={mobileMenu}/>
        <aside
          id="owner-preview-sidebar"
          className="workspace-sidebar owner-preview-sidebar"
        >
          <WorkspaceSidebarToggle
            collapsed={collapsed}
            disabled={colorOpen}
            controls="owner-preview-sidebar"
            onToggle={() =>
              productEditing
                ? setProductOverride(!collapsed)
                : setCollapsed((v) => !v)
            }
          />
          <div className="workspace-brand">
            {collapsed ? (
              <SynapseMark className="owner-preview-compact-logo" />
            ) : (
              <SynapseLogo />
            )}
          </div>
          {!collapsed && <p className="workspace-label owner-form-preview-label">{previewTitle}</p>}
          <nav className="workspace-nav" aria-label="เมนู Owner">
            {ownerPreviewNavigation.map(({ label, path }) => {
              const content = (
                <>
                  <MenuIcon path={path} />
                  <span className="owner-preview-menu-label">{label}</span>
                </>
              );
              const tooltip = collapsed ? label : undefined;
              const href = ownerRouteForLabel(label);
              const current = ownerCapabilities[screen]?.label===label || (screen==="webchat"&&label==="ลูกค้าและ Chat");
              return href ? (
                <Link
                  aria-label={label}
                  aria-current={current ? "page" : undefined}
                  title={tooltip}
                  className={
                    "workspace-nav-link" +
                    (current ? " owner-preview-current" : "")
                  }
                  href={href}
                  onClick={()=>mobileMenu.close()}
                  key={label}
                >
                  {content}
                </Link>
              ) : (
                <span
                  aria-label={label}
                  aria-disabled="true"
                  className="workspace-nav-link is-unavailable"
                  key={label}
                  title={tooltip ?? "เมนูนี้ยังไม่เปิดใช้งาน"}
                >
                  {content}
                </span>
              );
            })}
            <Link href="/admin/business-forms" className="workspace-nav-link owner-mobile-menu-admin" onClick={()=>mobileMenu.close()}><MenuIcon path="M10 6l-6 6 6 6M4 12h16"/><span>กลับ Super Admin</span></Link>
          </nav>
        </aside>
        <div className="workspace-main admin-workspace-main">
          <header
            ref={topbarRef}
            className="workspace-topbar owner-preview-topbar"
          >
            <div className="owner-preview-topbar-start">
              <MobileWorkspaceMenuButton menu={mobileMenu} controls="owner-preview-sidebar" label="เมนู Owner"/>
              <span className="workspace-topbar-title" title={previewTitle}>{previewTitle}</span>
              <span className="owner-mobile-page-title">{screen==="webchat"?ownerCapabilities.customers.label:ownerCapabilities[screen]?.label??"ข้อมูลธุรกิจ"}</span>
            </div>
            <div className="admin-topbar-actions"><a className="owner-install-assistant" href="/admin/owner-assistant-mobile/install" target="_blank" rel="noopener noreferrer" title="ติดตั้งแอปพลิเคชัน" aria-label="ติดตั้งแอปพลิเคชัน"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M8 3h8v18H8zM10 5h4M11 18h2"/></svg><span>ติดตั้งแอปพลิเคชัน</span></a><OwnerStorageMeter/><OwnerChatAlerts/>
              <button
                type="button"
                className={
                  "assistant-launcher" +
                  (assistantOpen || colorOpen ? " is-active" : "")
                }
                aria-expanded={assistantOpen || colorOpen}
                onClick={toggleAssistant}
              >
                <span aria-hidden="true">✦</span> AI ผู้ช่วย
              </button>
              <Link className="owner-desktop-admin-link" href="/admin/business-forms">กลับ Super Admin</Link>
            </div>
          </header>
          <div className="admin-workspace-row">
            <main className="workspace-content admin-workspace-content">
              <OwnerPreviewContent screen={screen} key={pageRevision}/>
            </main>
            {assistantOpen && (
              <FloatingOwnerAssistant
                screen={screen}
                onNavigate={navigateFromAssistant}
                initialRoom={draftRoom}
                onClose={() => {setAssistantOpen(false);setDraftRoom(null)}}
              />
            )}
          </div>
        </div>
      </div>
    </ConfirmActionProvider>
  );
}

export function OwnerPreviewContent({screen}:{screen:import("@/lib/owner-capabilities").OwnerScreen}){return (screen === "profile" ? (
                <BusinessSandbox />
              ) : screen === "catalog" ? (
                <BusinessCatalogWorkspace />
              ) : screen === "showcase" ? (
                <CustomerCatalogPreview />
              ) : screen === "staff" ? (
                <OwnerStaffWorkspace />
              ) : screen === "jobs" ? (
                <OwnerJobsWorkspace />
              ) : screen === "webchat" ? (
                <OwnerWebChatWorkspace />
              ) : screen === "credits" ? (
                <OwnerAiCredit />
              ) : (
                <LineTestInbox />
              ));}
