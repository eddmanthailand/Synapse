"use client";
import { useRef, useState } from "react";
import { useConfirmAction } from "@/components/confirm-action";
import {uploadCatalogImage} from "@/lib/catalog-media-client";
import { logoMimeTypes } from "@/lib/business-logo";
import { catalogImageUrl, type CatalogImage } from "@/lib/catalog-media";
import {
  resolveCatalogHero,
  type CatalogPresentation,
} from "@/lib/catalog-presentation";
import type { CustomerProduct } from "@/lib/customer-catalog";

type Props = {
  products: CustomerProduct[];
  settings: CatalogPresentation;
  onChange: (image: CatalogImage | undefined) => void;
  onBusy: (busy: boolean) => void;
};
export default function CatalogHeroField({
  products,
  settings,
  onChange,
  onBusy,
}: Props) {
  const confirm = useConfirmAction();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const picked = resolveCatalogHero(settings, products);
  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    onBusy(true);
    setError("");
    try {
      onChange(await uploadCatalogImage(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "อัปโหลดภาพหลักไม่สำเร็จ");
    } finally {
      setBusy(false);
      onBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  return (
    <div className="catalog-hero-setting">
      <div className="catalog-panel-title">
        <div>
          <h3>ภาพหลักแค็ตตาล็อก</h3>
          <p>อัปโหลดภาพที่แสดงด้านบนของแค็ตตาล็อกโดยเฉพาะ</p>
        </div>
      </div>
      <div className="catalog-hero-setting-grid">
        <div className="catalog-hero-selected">
          {picked ? (
            <img
              src={catalogImageUrl(picked.id, "display")}
              alt="ภาพปกที่เลือก"
            />
          ) : (
            <div className="customer-photo-placeholder">ยังไม่มีภาพปก</div>
          )}
          <small>
            {settings.heroImage
              ? "ภาพที่อัปโหลด"
              : "ยังไม่ได้ตั้งภาพหลัก · แสดงภาพตัวอย่างอัตโนมัติ"}
          </small>
        </div>
        <div className="catalog-hero-controls">
          <div className="catalog-row-actions">
            <input
              ref={input}
              type="file"
              hidden
              accept={logoMimeTypes.join(",")}
              onChange={(e) => void upload(e.target.files?.[0])}
            />
            <button
              type="button"
              className="pin-primary"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              {busy ? "กำลังเตรียมภาพ…" : "อัปโหลดภาพหลัก"}
            </button>
            <button
              type="button"
              className="pin-secondary"
              disabled={busy || !settings.heroImage}
              onClick={() =>
                confirm(
                  "เปลี่ยนกลับไปใช้ภาพสินค้าอัตโนมัติหรือไม่? รูปสินค้าเดิมจะไม่ถูกลบ",
                  () => onChange(undefined),
                  "ยืนยันเปลี่ยนภาพปก",
                  "ยืนยัน",
                )
              }
            >
              เอาภาพหลักออก
            </button>
          </div>
          <small>PNG · JPG · WebP · SVG สูงสุด 5 MB</small>
          {error && (
            <p role="alert" className="pin-error">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
