"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import WorkspaceSidebarToggle from "@/components/workspace-sidebar-toggle";
import AdminNavigation from "@/components/admin-navigation";
import SynapseLogo, { SynapseMark } from "@/components/synapse-logo";

export default function AdminAssistantWorkspace({
  children,
}: {
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [manualCollapsed,setManualCollapsed] = useState(false);
  const collapsed=manualCollapsed||isOpen;

  function closeAssistant() {
    setIsOpen(false);
    setIsExpanded(false);
  }

  return (
    <div className={`workspace-shell admin-preview-shell${collapsed?" is-sidebar-collapsed":""}`}>
      <aside id="admin-preview-sidebar" className="workspace-sidebar admin-preview-sidebar">
        <WorkspaceSidebarToggle collapsed={collapsed} disabled={isOpen} controls="admin-preview-sidebar" onToggle={()=>setManualCollapsed(v=>!v)}/>
        <Link aria-label="Synapse Admin" className="workspace-brand" href="/admin">
          {collapsed?<SynapseMark className="owner-preview-compact-logo"/>:<><SynapseLogo/><span className="workspace-brand-role">ADMIN</span></>}
        </Link>
        {!collapsed&&<p className="workspace-label">SUPER ADMIN</p>}
        <AdminNavigation collapsed={collapsed}/>
      </aside>
      <div className={`admin-workspace-main${isOpen ? " is-assistant-open" : ""}`}>
      <header className="workspace-topbar admin-workspace-topbar">
        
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

        {isOpen && (
          <aside
            aria-label="AI ผู้ช่วยระดับแพลตฟอร์ม"
            className={`admin-assistant-panel${isExpanded ? " is-expanded" : ""}`}
            id="admin-assistant-panel"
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

            <div className="admin-assistant-body">
              <div className="admin-assistant-scope">
                <span aria-hidden="true">▱</span>
                <span>ขอบเขต: ข้อมูลระดับแพลตฟอร์ม</span>
              </div>

              <div className="admin-assistant-intro">
                <span className="admin-assistant-mark" aria-hidden="true">S</span>
                <h3>ผู้ช่วยสำหรับการดูแล Synapse</h3>
                <p>
                  แผงนี้จะช่วยสรุปธุรกิจ สมาชิก และสถานะระบบตามสิทธิ์ Super Admin
                  หลังเชื่อมต่อบริการ AI
                </p>
              </div>

              <section className="admin-assistant-capabilities" aria-label="ความสามารถที่วางแผนไว้">
                <h3>ผู้ช่วยจะช่วยตรวจดู</h3>
                <div>ธุรกิจหรือสมาชิกที่รอตรวจ</div>
                <div>แพ็กเกจและวันต่ออายุ</div>
                <div>สถานะการเชื่อมต่อของแพลตฟอร์ม</div>
              </section>

              <div className="admin-assistant-notice" role="status">
                <strong>กำลังเตรียมการเชื่อมต่อ AI</strong>
                <span>ตอนนี้แผงผู้ช่วยยังไม่ส่งคำถามหรือแก้ไขข้อมูลจริง</span>
              </div>

              <div className="admin-assistant-approval-note">
                ข้อเสนอเปลี่ยนแปลงในอนาคตจะแสดงให้ตรวจและอนุมัติก่อนบันทึก
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
    </div>
  );
}
