"use client";
import InternalCostFields from "@/components/catalog/internal-cost-fields"; import { useConfirmAction } from "@/components/confirm-action";
import { useEffect,useState } from "react";
import {useOwnerAssistantBridge} from "@/lib/owner-assistant-bridge";
import {makeAssistantFields} from "@/lib/owner-assistant-context";
import type { Catalog, Product } from "@/lib/business-catalog";
import {
  type Decoration,
  type DecorationRule,
  emptyDecoration,
  emptyDecorationRule,
  validateDecoration,
  decorationRuleLabel,
} from "@/lib/catalog-decoration";

function Field({
  label,
  value,
  onChange,
  placeholder = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="profile-field catalog-field">
      <span>{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
export default function CatalogDecorationLibrary({
  catalog,
  product,
  onChange,
  onStatus,
}: {
  catalog: Catalog;
  product?: Product;
  onChange: (next: Catalog) => void;
  onStatus: (message: string) => void;
}) {
  const confirm = useConfirmAction();
  const [search, setSearch] = useState(""),
    [draft, setDraft] = useState<Decoration | null>(null),
    [error, setError] = useState("");
  useOwnerAssistantBridge(draft?{kind:"decoration",target:draft.id,title:"งานตกแต่ง · "+(draft.name||"งานใหม่"),fields:makeAssistantFields("decoration",draft),notes:JSON.stringify(draft.rules).slice(0,3500),priority:3}:null,patch=>{setDraft(d=>d?{...d,...patch}:d);setError("");onStatus("AI เติมร่างแล้ว กรุณาตรวจและบันทึกข้อมูล");});
  const decorations = catalog.decorations ?? []; useEffect(()=>{const id=new URLSearchParams(location.search).get("decoration");if(id){const d=decorations.find(x=>x.id===id);if(d)setDraft(d)}},[]);
  const filtered = decorations.filter((d) =>
    [d.name, d.code, d.description, ...d.rules.map(decorationRuleLabel)]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  function save(link = false) {
    if (!draft) return;
    const issue = validateDecoration(draft);
    if (issue) {
      setError(issue);
      return;
    }
    const d = draft;
    onChange({
      ...catalog,
      decorations: decorations.some((x) => x.id === d.id)
        ? decorations.map((x) => (x.id === d.id ? d : x))
        : [...decorations, d],
      products:
        link && product && d.enabled
          ? catalog.products.map((p) =>
              p.id === product.id
                ? {
                    ...p,
                    decorationIds: [
                      ...new Set([...(p.decorationIds ?? []), d.id]),
                    ],
                  }
                : p,
            )
          : catalog.products,
    });
    setDraft(null);
    setError("");
    onStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");
  }
  function updateRule(r: DecorationRule) {
    if (draft)
      setDraft({
        ...draft,
        rules: draft.rules.map((x) => (x.id === r.id ? r : x)),
      });
  }
  function link(d: Decoration) {
    if (!product || !d.enabled || product.decorationIds?.includes(d.id)) return;
    onChange({
      ...catalog,
      products: catalog.products.map((p) =>
        p.id === product.id
          ? { ...p, decorationIds: [...(p.decorationIds ?? []), d.id] }
          : p,
      ),
    });
    onStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");
  }
  return (
    <div className="catalog-decoration-library">
      <div className="catalog-panel-title">
        <div>
          <h2>คลังงานตกแต่ง</h2>
        </div>
        <button
          className="pin-secondary"
          onClick={() => {
            setDraft(emptyDecoration());
            setError("");
          }}
        >
          + ใหม่
        </button>
      </div>
      {draft && (
        <div className="catalog-material-editor"><InternalCostFields key={"decoration-"+draft.id} kind="decoration" id={draft.id} defaultUnit="ชิ้น"/>
          <div className="decoration-editor-heading">
            <h3>
              {decorations.some((d) => d.id === draft.id)
                ? "แก้ไขงานตกแต่ง"
                : "เพิ่มงานตกแต่ง"}
            </h3>
            <label className="catalog-toggle">
              <input
                type="checkbox"
                role="switch"
                aria-label="เปิดใช้งานงานตกแต่ง"
                checked={draft.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, enabled: e.target.checked })
                }
              />
              {draft.enabled ? "เปิดใช้งาน" : "ปิดใช้งาน"}
            </label>
          </div>
          <div className="decoration-form-grid">
            <Field
              label="ชื่องานตกแต่ง"
              value={draft.name}
              onChange={(name) => setDraft({ ...draft, name })}
              placeholder="เช่น สกรีนซิลค์สกรีน"
            />
            <Field
              label="รหัส"
              value={draft.code}
              onChange={(code) => setDraft({ ...draft, code })}
            />
          </div>
          <label className="profile-field">
            <span>รายละเอียด</span>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) =>
                setDraft({ ...draft, description: e.target.value })
              }
            />
          </label>
          <div className="catalog-panel-title">
            <h3>สเปกและราคา</h3>
            <button
              className="pin-secondary"
              onClick={() =>
                setDraft({
                  ...draft,
                  rules: [...draft.rules, emptyDecorationRule()],
                })
              }
            >
              + เพิ่มสเปก
            </button>
          </div>
          {draft.rules.map((r) => (
            <div className="catalog-decoration-rule" key={r.id}>
              <div className="decoration-form-grid">
                <Field
                  label="ชื่อสเปก"
                  value={r.label}
                  onChange={(label) => updateRule({ ...r, label })}
                  placeholder="สกรีน 1 สี ไม่เกิน A4"
                />
                <Field
                  label="จำนวนสี (เว้นว่าง = ไม่กำหนด)"
                  value={r.colors}
                  onChange={(colors) => updateRule({ ...r, colors })}
                />
              </div>
              <div className="decoration-form-grid">
                <Field
                  label="กว้างสูงสุด (ซม.)"
                  value={r.maxWidth}
                  onChange={(maxWidth) => updateRule({ ...r, maxWidth })}
                />
                <Field
                  label="สูงสูงสุด (ซม.)"
                  value={r.maxHeight}
                  onChange={(maxHeight) => updateRule({ ...r, maxHeight })}
                />
              </div>
              <small>ไม่จำกัดขนาด: เว้นว่างทั้งคู่</small>
              <div className="decoration-form-grid decoration-pricing-grid">
                <Field
                  label="ราคา (บาท)"
                  value={r.price}
                  onChange={(price) => updateRule({ ...r, price })}
                />
                <label className="profile-field decoration-price-basis">
                  <span>หน่วยคิดราคา</span>
                  <select
                    value={r.basis}
                    onChange={(e) =>
                      updateRule({
                        ...r,
                        basis: e.target.value as DecorationRule["basis"],
                      })
                    }
                  >
                    <option value="unit">ต่อชิ้น</option>
                    <option value="order">ต่องาน</option>
                  </select>
                </label>
              </div>
              <label className="profile-field">
                <span>เงื่อนไขเพิ่มเติมที่ต้องตรวจ</span>
                <textarea
                  rows={2}
                  value={r.notes}
                  onChange={(e) => updateRule({ ...r, notes: e.target.value })}
                />
              </label>
              <button
                className="pin-clear"
                onClick={() =>
                  confirm(
                    "ลบสเปก " +
                      (r.label || "นี้") +
                      " พร้อมเงื่อนไขราคาออกจากงานตกแต่งหรือไม่?",
                    () =>
                      setDraft({
                        ...draft,
                        rules: draft.rules.filter((x) => x.id !== r.id),
                      }),
                  )
                }
              >
                ลบสเปก
              </button>
            </div>
          ))}
          <small>
            ข้อมูลที่ไม่มีราคา ไม่ตรงเงื่อนไข หรือมีเงื่อนไขเพิ่มเติม ต้องให้
            Owner ประเมิน
          </small>
          {error && (
            <p className="pin-error" role="alert">
              {error}
            </p>
          )}
          <div className="catalog-row-actions">
            <button className="pin-secondary" onClick={() => setDraft(null)}>
              ยกเลิก
            </button>
            <button className="pin-primary" onClick={() => save()}>
              บันทึกงานตกแต่ง
            </button>
            {product && (
              <button className="pin-primary" onClick={() => save(true)}>
                บันทึกและผูกกับสินค้า
              </button>
            )}
          </div>
        </div>
      )}
      <input
        className="catalog-search"
        aria-label="ค้นหางานตกแต่ง"
        placeholder="ค้นหาชื่อ รหัส สเปก"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {filtered.map((d) => (
        <article className="catalog-decoration-row" key={d.id}>
          <div>
            <strong>{d.name}</strong>
            <small>
              {d.code} · {d.rules.length} สเปก ·{" "}
              {d.enabled ? "เปิดใช้งาน" : "ปิดใช้งาน"}
            </small>
            {d.rules.map((r) => (
              <p key={r.id}>{decorationRuleLabel(r)}</p>
            ))}
          </div>
          <div className="catalog-row-actions">
            {product ? (
              <button
                className="pin-secondary"
                disabled={!d.enabled || product.decorationIds?.includes(d.id)}
                onClick={() => link(d)}
              >
                {product.decorationIds?.includes(d.id)
                  ? "✓ ผูกแล้ว"
                  : "ผูกกับสินค้า"}
              </button>
            ) : (
              <button
                className="pin-secondary"
                onClick={() => {
                  setDraft(structuredClone(d));
                  setError("");
                }}
              >
                แก้ไข
              </button>
            )}
          </div>
        </article>
      ))}
      {!filtered.length && <p>ไม่พบงานตกแต่ง</p>}
    </div>
  );
}
