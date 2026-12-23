"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {superAdminCapabilities as items} from "@/lib/super-admin-capabilities";

export default function AdminNavigation({collapsed=false,onNavigate}:{collapsed?:boolean;onNavigate?:()=>void}) {
  const pathname = usePathname();
  return <nav className="workspace-nav" aria-label="เมนู Super Admin">
    {items.map(({label,href,icon})=>{const content=<><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icon}/></svg><span className="admin-menu-label">{label}</span></>;return href ? (
      <Link key={label} className="workspace-nav-link" aria-current={(pathname===href||(href!=="/admin"&&pathname.startsWith(href+"/")))?"page":undefined} href={href} onClick={onNavigate} aria-label={label} title={collapsed?label:undefined}>{content}</Link>
    ) : <span className="workspace-nav-link is-unavailable" key={label} aria-disabled="true" aria-label={label} title={label}>{content}</span>})}
  </nav>;
}
