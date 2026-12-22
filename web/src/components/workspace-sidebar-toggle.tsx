"use client";

export default function WorkspaceSidebarToggle({collapsed,disabled=false,controls,onToggle}:{collapsed:boolean;disabled?:boolean;controls:string;onToggle:()=>void}){
  const label=collapsed?"ขยายไซด์บาร์":"ยุบไซด์บาร์";
  return <button type="button" className="workspace-sidebar-edge-toggle" aria-label={label} title={label} aria-expanded={!collapsed} aria-controls={controls} disabled={disabled} onClick={onToggle}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={collapsed?"M9 6l6 6-6 6":"M15 6l-6 6 6 6"}/></svg>
  </button>;
}
