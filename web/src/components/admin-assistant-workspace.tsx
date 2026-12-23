"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {superAdminCapabilities} from "@/lib/super-admin-capabilities";
import {useMobileWorkspaceMenu,MobileWorkspaceMenuButton,MobileWorkspaceBackdrop} from "@/components/workspace-mobile-menu";
import WorkspaceSidebarToggle from "@/components/workspace-sidebar-toggle";
import AdminNavigation from "@/components/admin-navigation";
import SuperAdminAssistantChat from "@/components/super-admin-assistant-chat";
import SynapseLogo, { SynapseMark } from "@/components/synapse-logo";

export default function AdminAssistantWorkspace({
  children,
}: {
  children: ReactNode;
}) {
  const mobileMenu=useMobileWorkspaceMenu();
  const pathname=usePathname();
  const pageName=superAdminCapabilities.find(c=>c.href===pathname)?.label??"Super Admin";
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [manualCollapsed,setManualCollapsed] = useState(false);
  const collapsed=manualCollapsed||isOpen;

  function closeAssistant() {
    setIsOpen(false);
    setIsExpanded(false);
  }

  return (
    <div className={`workspace-shell admin-preview-shell${collapsed?" is-sidebar-collapsed":""}${mobileMenu.open?" is-mobile-nav-open":""}`}>
      <MobileWorkspaceBackdrop menu={mobileMenu}/>
      <aside id="admin-preview-sidebar" className="workspace-sidebar admin-preview-sidebar">
        <WorkspaceSidebarToggle collapsed={collapsed} disabled={isOpen} controls="admin-preview-sidebar" onToggle={()=>setManualCollapsed(v=>!v)}/>
        <Link aria-label="Synapse Admin" className="workspace-brand" href="/admin">
          {collapsed?<SynapseMark className="owner-preview-compact-logo"/>:<><SynapseLogo/><span className="workspace-brand-role">ADMIN</span></>}
        </Link>
        {!collapsed&&<p className="workspace-label">SUPER ADMIN</p>}
        <AdminNavigation collapsed={collapsed} onNavigate={()=>mobileMenu.close()}/>
      </aside>
      <div className={`admin-workspace-main${isOpen ? " is-assistant-open" : ""}`}>
      <header className="workspace-topbar admin-workspace-topbar">
        <div className="admin-mobile-topbar-start"><MobileWorkspaceMenuButton menu={mobileMenu} controls="admin-preview-sidebar" label="เมนู Super Admin"/><span className="owner-mobile-page-title">{pageName}</span></div>
        
        <div className="admin-topbar-actions">
          <button
            aria-expanded={isOpen}
            aria-controls="admin-assistant-panel"
            className={`assistant-launcher${isOpen ? " is-active" : ""}`}
            onClick={() => setIsOpen((open) => !open)}
            type="button"
          >
            <span aria-hidden="true">✦</span>
            AI ผู้ช่วย
          </button>
          <span className="owner-session">Super Admin</span>
        </div>
      </header>

      <div className="admin-workspace-row">
        <main className="workspace-content admin-workspace-content">{children}</main>

        {(
          <aside
            aria-label="AI ผู้ช่วยระดับแพลตฟอร์ม"
            className={`admin-assistant-panel${isExpanded ? " is-expanded" : ""}`}
            id="admin-assistant-panel"
            style={isOpen?undefined:{display:"none"}}
          >
            <header className="admin-assistant-header">
              <div>
                <p className="admin-assistant-eyebrow">ผู้ช่วยส่วนกลาง</p>
                <h2><span aria-hidden="true">✦</span> AI ผู้ช่วย</h2>
              </div>
              <div className="admin-assistant-controls">
                <button
                  aria-label={isExpanded ? "ยุบแผง AI ผู้ช่วย" : "ขยาย AI ผู้ช่วยเต็มหน้าจอ"}
                  className="assistant-icon-button"
                  onClick={() => setIsExpanded((expanded) => !expanded)}
                  type="button"
                >
                  {isExpanded ? "↙" : "⛶"}
                </button>
                <button
                  aria-label="ปิด AI ผู้ช่วย"
                  className="assistant-icon-button"
                  onClick={closeAssistant}
                  type="button"
                >
                  ×
                </button>
              </div>
            </header>

            <SuperAdminAssistantChat/>

          </aside>
        )}
      </div>
    </div>
    </div>
  );
}
