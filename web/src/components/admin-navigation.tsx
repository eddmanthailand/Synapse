"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { label: "ภาพรวมระบบ", href: "/admin", icon:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z" },
  { label: "การเชื่อมต่อ", href: "/admin/connections", icon:"M9 3v5 M15 3v5 M7 8h10v3a5 5 0 0 1-10 0z M12 16v5" },
  { label: "AI Model", href: "/admin/ai-model", icon:"M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z M19 2v4 M17 4h4" },
  { label: "ฟอร์มธุรกิจ", href: "/admin/business-forms", icon:"M6 3h8l4 4v14H6z M14 3v5h5 M9 12h6 M9 16h6" },
  { label: "Owner และบริการ", href: null, icon:"M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M17 5a3 3 0 1 1 0 6" },
  { label: "Landing Page", href: null, icon:"M3 4h18v16H3z M3 9h18 M7 13h10 M7 16h6" },
];

export default function AdminNavigation({collapsed=false}:{collapsed?:boolean}) {
  const pathname = usePathname();
  return <nav className="workspace-nav" aria-label="เมนู Super Admin">
    {items.map(({label,href,icon})=>{const content=<><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icon}/></svg><span className="admin-menu-label">{label}</span></>;return href ? (
      <Link key={label} className="workspace-nav-link" aria-current={(pathname===href||(href!=="/admin"&&pathname.startsWith(href+"/")))?"page":undefined} href={href} aria-label={label} title={collapsed?label:undefined}>{content}</Link>
    ) : <span className="workspace-nav-link is-unavailable" key={label} aria-disabled="true" aria-label={label} title={label}>{content}</span>})}
  </nav>;
}
