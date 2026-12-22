import Link from "next/link";
import { businessTypes } from "@/lib/business-form-blueprint";

export default function AdminBusinessFormsPage() {
  return (
    <section className="business-templates-page business-template-picker">
      <header className="business-templates-heading">
        <h1>ฟอร์มธุรกิจ</h1>
      </header>
      <nav className="business-type-tabs" aria-label="เลือกฟอร์มธุรกิจ">
        {businessTypes.map(({ key, label, href }) => href ? (
          <Link className="business-type-choice is-active" href={href} key={key}>
            <span>{label}</span><span aria-hidden="true" className="business-type-arrow">→</span>
          </Link>
        ) : (
          <button className="business-type-choice" disabled key={key} type="button">
            <span>{label}</span><small>ยังไม่เปิดใช้งาน</small>
          </button>
        ))}
      </nav>
    </section>
  );
}
