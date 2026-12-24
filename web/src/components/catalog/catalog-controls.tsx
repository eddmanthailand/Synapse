import {
  catalogImageUrl,
  hexForColor,
  type CatalogImage,
} from "@/lib/catalog-media";
import type { Material, Product } from "@/lib/business-catalog";
export function Field({
  label,
  value,
  onChange,
  placeholder = "",
  type = "text",
  ownerField,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  ownerField?: string;
}) {
  return (
    <label className="profile-field catalog-field" data-owner-field={ownerField}>
      <span>{label}</span>
      <input
        type={type}
        inputMode={type === "number" ? "decimal" : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function Toggle({
  enabled,
  label,
  onChange,
}: {
  enabled: boolean;
  label: string;
  onChange: (enabled: boolean) => void;
}) {
  return (
    <label className="catalog-toggle">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={enabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{enabled ? "เปิดใช้งาน" : "ปิดใช้งาน"}</span>
    </label>
  );
}
export function Thumb({
  material = false,
  images = [],
}: {
  material?: boolean;
  images?: CatalogImage[];
}) {
  if (images.length)
    return (
      <div className={"catalog-thumb" + (material ? " is-material" : "")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- authenticated private asset */}
        <img
          src={catalogImageUrl(images[0].id, material ? "small" : "display")}
          alt="ภาพปก"
        />
      </div>
    );
  return (
    <div
      className={"catalog-thumb" + (material ? " is-material" : "")}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {material ? (
          <>
            <path d="M7 13h34v26H7z M7 13l7-7h20l7 7 M7 21h34 M15 13v26 M24 13v26 M33 13v26" />
          </>
        ) : (
          <>
            <path d="M10 17h28l3 25H7z M17 18v-5a7 7 0 0 1 14 0v5" />
          </>
        )}
      </svg>
    </div>
  );
}
export const swatches = (m: Material | Product) => (
  <div className="catalog-chips">
    {m.colors.map((color) => (
      <span key={color}>
        {hexForColor(color, m.colorHex) && (
          <i
            className="catalog-color-dot"
            style={{ background: hexForColor(color, m.colorHex) }}
          />
        )}
        {color}
      </span>
    ))}
  </div>
);
