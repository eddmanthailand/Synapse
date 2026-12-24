"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { publicCatalogImageUrl } from "@/lib/catalog/public-url";
import Link from "next/link";
import {CatalogWebChat} from "./catalog-web-chat";
import {
  projectCustomerCatalog,
  emptyInquiry,
  buildInquiry,
  buildInquiryForSend,
  sizeQuantitySummary,
  lineInquiryUrl,
  type CustomerCatalog,
  type CustomerProduct,
  type CustomerMaterial,
  type MaterialSelection,
  type InquirySelection,
} from "@/lib/customer-catalog";
import { catalogImageUrl, type CatalogImage } from "@/lib/catalog-media";
import {
  presentationFields,
  validateCatalogPresentation,
  resolveCatalogHero,
  type CatalogPresentation,
} from "@/lib/catalog-presentation";
import type { Catalog } from "@/lib/business-catalog";
import CatalogHeroField from "@/components/catalog/catalog-hero-field";

const PublicCatalogContext=createContext(false);
function Photo({ asset, name }: { asset?: CatalogImage; name: string }) {
  const isPublic=useContext(PublicCatalogContext);
  return asset ? (
    // eslint-disable-next-line @next/next/no-img-element -- protected catalog preview assets
    <img src={isPublic?publicCatalogImageUrl(asset.id):catalogImageUrl(asset.id, "display")} alt={name} />
  ) : (
    <div className="customer-photo-placeholder">
      <span aria-hidden="true">◇</span>
      <small>ยังไม่มีรูปสินค้า</small>
    </div>
  );
}
const roleNames = {
  secondary: "วัตถุดิบประกอบ",
  accessory: "Accessories",
} as const;
function MaterialChooser({
  materials,
  picks,
  onChange,
  label,
}: {
  materials: CustomerMaterial[];
  picks: Record<string, MaterialSelection[]>;
  onChange: (next: Record<string, MaterialSelection[]>) => void;
  label: string;
}) {
  const families = Array.from(
    new Map(materials.map((m) => [m.familyId, m])).values(),
  );
  function toggleFamily(id: string) {
    const next = { ...picks };
    if (Object.hasOwn(next, id)) delete next[id];
    else next[id] = [{ materialId: "", colors: [], partName: "" }];
    onChange(next);
  }
  function toggleSpec(familyId: string, id: string) {
    const parts = picks[familyId] ?? [];
    const existing = parts.some((p) => p.materialId === id);
    const next = existing
      ? parts.filter((p) => p.materialId !== id)
      : [
          ...parts.filter((p) => p.materialId),
          { materialId: id, colors: [], partName: "" },
        ];
    onChange({
      ...picks,
      [familyId]: next.length
        ? next
        : [{ materialId: "", colors: [], partName: "" }],
    });
  }
  function toggleColor(familyId: string, id: string, color: string) {
    onChange({
      ...picks,
      [familyId]: (picks[familyId] ?? []).map((p) =>
        p.materialId === id
          ? {
              ...p,
              colors: p.colors.includes(color)
                ? p.colors.filter((c) => c !== color)
                : [...p.colors, color],
            }
          : p,
      ),
    });
  }
  return (
    <div className="customer-material-chooser">
      <div className="customer-material-options">
        {families.map((m) => {
          const specs = materials.filter((x) => x.familyId === m.familyId);
          const selected = specs.flatMap((spec) => {
            const pick = picks[m.familyId]?.find(
              (p) => p.materialId === spec.id,
            );
            return pick ? [{ spec, pick }] : [];
          });
          return (
            <button
              key={m.familyId}
              aria-label={label + " " + m.familyName}
              aria-pressed={Object.hasOwn(picks, m.familyId)}
              onClick={() => toggleFamily(m.familyId)}
            >
              <Photo asset={m.images[0]} name={m.familyName} />
              <strong>{m.familyName}</strong>
              {selected.length ? (
                <span
                  className="customer-material-selection-summary"
                  aria-live="polite"
                >
                  {selected.map(({ spec, pick }) => (
                    <span key={spec.id}>
                      <b>✓ {spec.specName}</b>
                      {" · "}
                      {pick.colors.length
                        ? pick.colors.join(", ")
                        : "ยังไม่ได้เลือกสี"}
                    </span>
                  ))}
                </span>
              ) : (
                <small>
                  {Object.hasOwn(picks, m.familyId)
                    ? "กรุณาเลือกสเปก"
                    : specs.length + " สเปก"}
                </small>
              )}
            </button>
          );
        })}
      </div>
      {Object.entries(picks).map(([familyId, parts]) => {
        const specs = materials
          .filter((m) => m.familyId === familyId)
          .sort((a, b) =>
            a.specName.localeCompare(b.specName, "th", { numeric: true }),
          );
        if (!specs.length) return null;
        return (
          <section className="customer-selected-specs" key={familyId}>
            <h4>เลือกสเปก {specs[0].familyName} (เลือกได้หลายสเปก)</h4>
            <div className="customer-material-options">
              {specs.map((m) => (
                <button
                  key={m.id}
                  aria-label={m.label}
                  aria-pressed={parts.some((p) => p.materialId === m.id)}
                  onClick={() => toggleSpec(familyId, m.id)}
                >
                  <Photo asset={m.images[0]} name={m.specName} />
                  <strong>{m.specName}</strong>
                </button>
              ))}
            </div>
            {parts
              .filter((p) => p.materialId)
              .map((pick) => {
                const m = specs.find((s) => s.id === pick.materialId);
                return (
                  m && (
                    <div className="customer-fabric-part" key={m.id}>
                      <h4>
                        สี {m.familyName} · {m.specName} (เลือกได้หลายสี)
                      </h4>
                      <div className="customer-options">
                        {m.colors.map((c) => (
                          <button
                            key={c.name}
                            aria-label={m.label + " สี " + c.name}
                            aria-pressed={pick.colors.includes(c.name)}
                            onClick={() => toggleColor(familyId, m.id, c.name)}
                          >
                            {c.hex && (
                              <i
                                className="catalog-color-dot"
                                style={{ background: c.hex }}
                              />
                            )}
                            {c.name}
                          </button>
                        ))}
                      </div>
                      {!m.colors.length && (
                        <p>กรุณาสอบถามสีที่ต้องการกับร้าน</p>
                      )}
                    </div>
                  )
                );
              })}
          </section>
        );
      })}
    </div>
  );
}
function ProductDetail({
  product,
  onBack,
  lineId,
  preview,
  onRequestQuote,
}: {
  product: CustomerProduct;
  onBack: () => void;
  lineId: string;
  preview: boolean;
  onRequestQuote?: (summary:string)=>void;
}) {
  const [selection, setSelection] = useState<InquirySelection>(emptyInquiry),
    [photo, setPhoto] = useState(0),
    [message, setMessage] = useState("");
  const update = (part: Partial<InquirySelection>) => {
    setSelection((prev) => ({ ...prev, ...part }));
    setMessage("");
  };
  const primary = product.materials.filter((m) => m.role === "primary");
  const secondary = product.materials.filter((m) => m.role === "secondary");
  const toggle = (items: string[], id: string) =>
    items.includes(id) ? items.filter((x) => x !== id) : [...items, id];
  const chosenSizeIds = selection.sizeIds ?? [];
  const distribution = sizeQuantitySummary(selection);
  function toggleSize(id: string) {
    const sizeIds = toggle(chosenSizeIds, id);
    const sizeQuantities = Object.fromEntries(
      Object.entries(selection.sizeQuantities ?? {}).filter(([key]) =>
        sizeIds.includes(key),
      ),
    );
    update({ sizeIds, sizeQuantities });
  }
  const result = buildInquiryForSend(product, selection);
  const summary = buildInquiry(product, selection, true)?.text ?? "";
  const summaryRef=useRef<HTMLTextAreaElement>(null);
  const missingCustomSize=(selection.sizeIds?.includes("custom")||selection.sizeId==="custom")&&!selection.notes.trim();
  const missingCustomMaterial=selection.materialId==="custom"&&!selection.notes.trim()&&!selection.primaryNotes.trim();
  const guidance = result
    ? missingCustomSize || missingCustomMaterial
      ? "ส่งรายละเอียดเบื้องต้นได้เลย ร้านจะสอบถามขนาดหรือวัสดุพิเศษที่ยังไม่ระบุเพิ่มเติม"
      : result.needsReview
        ? "ร้านจะตรวจรายละเอียดเพิ่มเติมก่อนเสนอราคา"
        : "ร้านจะตรวจสอบและยืนยันราคาอีกครั้ง"
    : "กรุณาระบุจำนวนที่ต้องการก่อนส่ง หากแยกตามไซซ์ให้กรอกครบทุกไซซ์ (ยังคัดลอกข้อความได้)";
  async function copy() {
    if(!summary)return;
    try {
      if(!navigator.clipboard?.writeText)throw Error("Clipboard unavailable");
      await navigator.clipboard.writeText(summary);
      setMessage("คัดลอกข้อความแล้ว");
      return;
    } catch {
      const field=summaryRef.current;
      if(field){
        field.focus();field.select();field.setSelectionRange(0,field.value.length);
        try{if(document.execCommand("copy")){setMessage("คัดลอกข้อความแล้ว");return;}}catch{}
      }
      setMessage("เลือกข้อความให้แล้ว แตะค้างและกดคัดลอกได้เลย");
    }
  }
  const url = result ? lineInquiryUrl(lineId, result.text) : null;
  return (
    <div className="customer-detail">
      <button className="customer-back" onClick={onBack}>
        ← กลับไปดูสินค้า
      </button>
      <div className="customer-detail-grid">
        <div className="customer-detail-media">
          <div className="customer-detail-photo">
            <Photo asset={product.images[photo]} name={product.name} />
          </div>
          {product.images.length > 1 && (
            <div className="customer-photo-swatches">
              {product.images.map((asset, i) => (
                <button
                  className="customer-photo-option"
                  aria-pressed={photo === i}
                  key={asset.id}
                  onClick={() => setPhoto(i)}
                >
                  <Photo asset={asset} name={"ภาพ " + (i + 1)} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="customer-detail-form">
          <span className="customer-kicker">
            {product.code || "MADE TO ORDER"}
          </span>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          <div className="customer-note">
            สินค้าเป็นแบบอ้างอิง สามารถขอปรับรายละเอียดตามความต้องการได้
          </div>
          <fieldset>
            <legend>1. เลือกไซซ์และขนาด (เลือกได้หลายไซซ์)</legend>
            <div className="customer-options">
              {product.sizes.map((s) => (
                <button
                  key={s.id}
                  aria-pressed={selection.sizeIds?.includes(s.id)}
                  onClick={() => toggleSize(s.id)}
                >
                  {s.label}
                </button>
              ))}
              <button
                aria-pressed={selection.sizeIds?.includes("custom")}
                onClick={() => toggleSize("custom")}
              >
                ขนาดอื่นตามต้องการ
              </button>
            </div>
            {(chosenSizeIds.length > 1 || distribution.active) && (
              <details className="customer-size-distribution">
                <summary>
                  ระบุจำนวนแยกตามไซซ์
                  {distribution.active
                    ? " · รวม " +
                      distribution.total +
                      " หน่วย" +
                      (distribution.complete ? "" : " (ยังไม่ครบ)")
                    : ""}
                </summary>
                <p>กรอกเมื่อทราบจำนวนแต่ละไซซ์ ระบบจะรวมยอดให้อัตโนมัติ</p>
                {chosenSizeIds.map((id) => (
                  <label key={id} className="customer-size-quantity">
                    <span>
                      {id === "custom"
                        ? "ขนาดพิเศษ"
                        : product.sizes.find((s) => s.id === id)?.label}
                    </span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      max="999999999"
                      aria-label={
                        "จำนวน " +
                        (id === "custom"
                          ? "ขนาดพิเศษ"
                          : product.sizes.find((s) => s.id === id)?.label)
                      }
                      value={selection.sizeQuantities?.[id] ?? ""}
                      onChange={(e) =>
                        update({
                          sizeQuantities: {
                            ...selection.sizeQuantities,
                            [id]: e.target.value,
                          },
                          quantity: "",
                        })
                      }
                      placeholder="จำนวน"
                    />
                  </label>
                ))}
                {distribution.active && !distribution.complete && (
                  <p className="customer-note">
                    กรุณาระบุจำนวนให้ครบทุกไซซ์ (จำนวนเต็มบวก)
                  </p>
                )}
              </details>
            )}
            {!distribution.active && (
              <label className="customer-field">
                จำนวนที่ต้องการ
                {(selection.sizeIds ?? []).length > 1 ? " (จำนวนรวม)" : ""}
                <input
                  aria-label="จำนวนที่ต้องการ"
                  type="number"
                  min="1"
                  step="1"
                  value={distribution.quantity}
                  onChange={(e) => update({ quantity: e.target.value })}
                  placeholder="เช่น 100"
                />
              </label>
            )}
          </fieldset>
          <fieldset>
            <legend>2. วัตถุดิบหลักและสี</legend>
            <p>เลือกได้หลายชนิด หลายสเปก และหลายสีตามสเปกที่เลือก</p>
            <MaterialChooser
              materials={primary}
              picks={selection.primarySelections ?? {}}
              onChange={(primarySelections) => update({ primarySelections })}
              label="เลือกวัตถุดิบหลัก"
            />
            <div className="customer-options">
              <button
                aria-pressed={selection.materialId === "custom"}
                onClick={() =>
                  update({
                    materialId:
                      selection.materialId === "custom" ? "" : "custom",
                  })
                }
              >
                วัสดุอื่นตามต้องการ
              </button>
            </div>
            <label className="customer-field">
              รายละเอียดวัตถุดิบหลักเพิ่มเติม
              <textarea
                rows={3}
                maxLength={1000}
                value={selection.primaryNotes}
                onChange={(e) => update({ primaryNotes: e.target.value })}
                placeholder="เช่น ท่อนบนใช้แคนวาส 8 oz สีครีม ท่อนล่าง 12 oz สีกรมท่า"
              />
            </label>
          </fieldset>
          {secondary.length > 0 && (
            <fieldset>
              <legend>3. วัตถุดิบประกอบ (เลือกเพิ่มเติม)</legend>
              <MaterialChooser
                materials={secondary}
                picks={selection.secondarySelections ?? {}}
                onChange={(secondarySelections) =>
                  update({ secondarySelections })
                }
                label="เลือกวัตถุดิบประกอบ"
              />
            </fieldset>
          )}
          {(["accessory"] as const).map((role) => {
            const materials = product.materials.filter((m) => m.role === role);
            return (
              (materials.length > 0 || role === "accessory") && (
                <fieldset key={role}>
                  <legend>{roleNames[role]} (เลือกเพิ่มเติม)</legend>
                  <div className="customer-options">
                    {materials.map((m) => (
                      <button
                        key={m.id}
                        aria-pressed={selection.extraMaterials.includes(m.id)}
                        onClick={() =>
                          update({
                            extraMaterials: toggle(
                              selection.extraMaterials,
                              m.id,
                            ),
                          })
                        }
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {role === "accessory" && (
                    <label className="customer-field">
                      Accessories ที่ต้องการเพิ่มเติม
                      <textarea
                        rows={3}
                        maxLength={500}
                        value={selection.accessoryNotes}
                        onChange={(e) =>
                          update({ accessoryNotes: e.target.value })
                        }
                        placeholder="เช่น เพิ่มซิป ห่วงคล้อง หรือสายแบบอื่น"
                      />
                    </label>
                  )}
                </fieldset>
              )
            );
          })}
          <fieldset>
            <legend>4. งานตกแต่ง (ไม่บังคับ)</legend>
            {product.decorations.map((d) => (
              <div className="customer-decoration" key={d.id}>
                <button
                  type="button"
                  className="customer-decoration-choice"
                  aria-pressed={selection.decorations.includes(d.id)}
                  onClick={() =>
                    update({ decorations: toggle(selection.decorations, d.id) })
                  }
                >
                  <span>{d.name}</span>
                  <span
                    className="customer-decoration-indicator"
                    aria-hidden="true"
                  >
                    {selection.decorations.includes(d.id) ? "✓" : "+"}
                  </span>
                </button>
                {selection.decorations.includes(d.id) && (
                  <select
                    aria-label={"สเปก " + d.name}
                    value={selection.decorationSpecs[d.id] || ""}
                    onChange={(e) =>
                      update({
                        decorationSpecs: {
                          ...selection.decorationSpecs,
                          [d.id]: e.target.value,
                        },
                      })
                    }
                  >
                    <option value="">ขอคำแนะนำสเปก</option>
                    {d.specs.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
            <label className="customer-field">
              รายละเอียดงานตกแต่งเพิ่มเติม
              <textarea
                rows={3}
                maxLength={500}
                value={selection.decorationNotes}
                onChange={(e) => update({ decorationNotes: e.target.value })}
                placeholder="เช่น ปักโลโก้ขนาดพิเศษ พิมพ์สองด้าน หรือสกรีนหลายสี"
              />
            </label>
          </fieldset>
          <label className="customer-field">
            ความต้องการเพิ่มเติม
            <textarea
              rows={4}
              maxLength={1500}
              value={selection.notes}
              onChange={(e) => update({ notes: e.target.value })}
              placeholder="เช่น ท่อนบนใช้แคนวาส 8 oz ท่อนล่าง 12 oz หรือระบุจำนวนแต่ละไซซ์และวันใช้งาน"
            />
          </label>
          <p className="customer-note">{guidance}</p>
          <section className="customer-summary">
            <h3>ตรวจรายละเอียดก่อนส่ง</h3>
            <small>สรุปอัตโนมัติตามตัวเลือกที่คุณกรอก</small>
            <textarea
              ref={summaryRef}
              readOnly
              rows={10}
              value={summary}
              aria-label="ข้อความสรุปขอราคา"
            />
            <div className="customer-send-actions">
              <button
                className="customer-secondary"
                disabled={!summary.trim()}
                onClick={() => void copy()}
              >
                คัดลอกข้อความ
              </button>
              {onRequestQuote ? <button className="customer-primary" disabled={!result} onClick={()=>result&&onRequestQuote("ขอใบเสนอราคา\n"+result.text)}>ส่งรายละเอียดเพื่อขอใบเสนอราคา</button> : url && !preview ? (
                <a className="customer-primary" href={url}>
                  ส่งรายละเอียดผ่าน LINE
                </a>
              ) : (
                <button className="customer-primary" disabled>
                  ส่งรายละเอียดผ่าน LINE
                </button>
              )}
            </div>
            {message && <p role="status" className="customer-note">{message}</p>}
            <small>
              {preview
                ? "พื้นที่ตัวอย่าง: เปิดแชทและตรวจข้อความได้ แต่ยังไม่ส่งจริง"
                : onRequestQuote ? "เปิดแชทของร้าน ตรวจข้อความและกดส่ง" : "เปิดแชท LINE OA และกดส่งข้อความจากบัญชีของคุณ"}
            </small>
          </section>
        </div>
      </div>
    </div>
  );
}
export function CustomerCatalogView({
  catalog,
  lineId = "",
  preview = true,
  initialProductId,
  webChatReady=false,
  initialChatOpen=false,
}: {
  catalog: CustomerCatalog;
  lineId?: string;
  preview?: boolean;
  initialProductId?: string;
  webChatReady?:boolean;
  initialChatOpen?:boolean;
}) {
  const [search, setSearch] = useState(""),
    [selected, setSelected] = useState<CustomerProduct | null>(()=>catalog.products.find(p=>p.id===initialProductId)??null),
    [chatOpen, setChatOpen] = useState(initialChatOpen&&webChatReady),
    [quote,setQuote]=useState(""),
    [chatText, setChatText] = useState(""),[showChatLauncher,setShowChatLauncher]=useState(false);
  const brandRef=useRef<HTMLElement>(null);
  useEffect(()=>{const el=brandRef.current;if(!el)return;const observer=new IntersectionObserver(([entry])=>setShowChatLauncher(!entry.isIntersecting),{threshold:0.1});observer.observe(el);return()=>observer.disconnect()},[]);
  const filtered = catalog.products.filter((p) =>
    [p.name, p.code, p.description, ...p.materials.map((m) => m.label)]
      .join(" ")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const chatUrl = lineInquiryUrl(lineId);
  return (
    <PublicCatalogContext.Provider value={!preview}><section className="customer-catalog">
      <header className="customer-brand" ref={brandRef}>
        <div className="customer-brand-icon">✦</div>
        <div>
          <strong>{catalog.name}</strong>
          <small>MADE TO ORDER · PRODUCT CATALOG</small>
        </div>
        {!preview && chatUrl && !webChatReady ? <a className="customer-secondary" href={chatUrl}>คุยกับ AI Admin ทาง LINE</a> : <button
          className="customer-secondary"
          aria-expanded={chatOpen}
          onClick={() => setChatOpen((v) => !v)}
        >
          คุยกับ AI Admin
        </button>}
      </header>
      {selected ? (
        <ProductDetail
          key={selected.id}
          product={selected}
          onBack={() => setSelected(null)}
          lineId={lineId}
          preview={preview}
          onRequestQuote={preview||webChatReady?(summary)=>{setQuote(summary);if(preview)setChatText(summary);setChatOpen(true);}:undefined}
        />
      ) : (
        <>
          <div className="customer-hero">
            <div>
              <span className="customer-kicker">
                {catalog.presentation.heroEyebrow}
              </span>
              <h1>{catalog.presentation.heroTitle}</h1>
              <p>{catalog.presentation.heroSummary}</p>
              <small>{catalog.presentation.heroNote}</small>
            </div>
            <div className="customer-hero-photo">
              <Photo
                asset={resolveCatalogHero(
                  catalog.presentation,
                  catalog.products,
                )}
                name="ภาพตัวอย่างสินค้า"
              />
            </div>
          </div>
          <section className="customer-list">
            <div className="customer-list-heading">
              <div>
                <span className="customer-kicker">
                  {catalog.presentation.collectionEyebrow}
                </span>
                <h2>{catalog.presentation.collectionTitle}</h2>
              </div>
              <span>{filtered.length} แบบ</span>
            </div>
            <label className="customer-search">
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="ค้นหาสินค้าในแค็ตตาล็อก"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อสินค้า วัสดุ หรือรหัส"
              />
            </label>
            <div className="customer-grid">
              {filtered.map((p) => (
                <article className="customer-card" key={p.id}>
                  <div className="customer-card-photo">
                    <Photo name={p.name} asset={p.images[0]} />
                  </div>
                  <div className="customer-card-content">
                    <span className="customer-kicker">{p.code}</span>
                    <h3>{p.name}</h3>
                    <p>{p.description}</p>
                    <div className="customer-card-meta">
                      {p.sizes.length} ไซซ์ ·{" "}
                      {
                        new Set(
                          p.materials
                            .filter((m) => m.role === "primary")
                            .map((m) => m.familyId),
                        ).size
                      }{" "}
                      ชนิดวัตถุดิบหลัก
                    </div>
                    <button
                      className="customer-primary"
                      onClick={() => setSelected(p)}
                    >
                      เลือกสินค้าและสเปก →
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {!filtered.length && <p>ไม่พบสินค้าที่ตรงกับการค้นหา</p>}
          </section>
        </>
      )}
      <footer className="customer-footer">
        {catalog.name}
        {catalog.presentation.footerNote
          ? " · " + catalog.presentation.footerNote
          : ""}
      </footer>
      {showChatLauncher&&!chatOpen&&(!preview&&chatUrl&&!webChatReady?<a className="customer-chat-launcher" href={chatUrl} aria-label="คุยกับ AI Admin ทาง LINE"><span aria-hidden="true">✦</span> คุยกับ AI Admin</a>:<button type="button" className="customer-chat-launcher" onClick={()=>setChatOpen(true)} aria-label="คุยกับ AI Admin"><span aria-hidden="true">✦</span> คุยกับ AI Admin</button>)}
      {chatOpen&&webChatReady&&!preview&&<CatalogWebChat name={catalog.name} onClose={()=>{setChatOpen(false);setQuote("");}} quote={quote} chatUrl={chatUrl}/>}
      {chatOpen && (!webChatReady||preview) && (
        <aside
          className="customer-chat-panel customer-chat-compact"
          role="dialog"
          aria-label="AI Admin ช่วยเลือกสินค้า"
        >
          <header>
            <div>
              <strong>✦ AI Admin</strong>
              <small>{catalog.name} · ช่วยเลือกสินค้า</small>
            </div>
            <button
              className="customer-secondary"
              onClick={() => {setChatOpen(false);setQuote("");}}
            >
              ปิด
            </button>
          </header>
          <div className="customer-chat-body">
            <div className="customer-note">
              สวัสดีค่ะ หากยังไม่แน่ใจว่าจะเลือกทรง ขนาด หรือวัสดุแบบไหน
              เล่าโจทย์ของคุณให้เราฟังได้เลย
            </div>
            {!(preview&&quote)&&<div className="customer-options">
              {[
                "ช่วยแนะนำสินค้า",
                "อยากทำตามแบบของตัวเอง",
                "ขอคำแนะนำวัสดุ",
              ].map((t) => (
                <button key={t} onClick={() => setChatText(t)}>
                  {t}
                </button>
              ))}
            </div>}
            <p className="customer-note">
              ตัวอย่างหน้าต่างแชท ยังไม่เชื่อม AI Admin จริง
              และยังไม่เก็บข้อมูลผู้เยี่ยมชม
            </p>
          </div>
          <footer className="customer-chat-composer">
            <div className="customer-chat-compose-row">
              <textarea aria-label="ข้อความ"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                rows={1}
                placeholder="พิมพ์ข้อความ"
              />
              <button className="customer-primary customer-chat-icon" aria-label="ส่งข้อความ" disabled>↑</button>
            </div>
            {chatUrl && !preview && (
              <a
                className="customer-secondary"
                href={lineInquiryUrl(lineId, chatText) ?? chatUrl}
              >
                คุยต่อผ่าน LINE
              </a>
            )}
          </footer>
        </aside>
      )}
    </section></PublicCatalogContext.Provider>
  );
}
export default function CustomerCatalogPreview({
  full = false,
}: {
  full?: boolean;
}) {
  const [catalog, setCatalog] = useState<CustomerCatalog | null>(null),
    [status, setStatus] = useState("กำลังโหลดข้อมูลที่บันทึก…"),
    [lineId, setLineId] = useState(""),
    [settings, setSettings] = useState<CatalogPresentation | null>(null),
    [updatedAt, setUpdatedAt] = useState<string | null>(null),
    [editing, setEditing] = useState(false),
    [saving, setSaving] = useState(false),
    [mediaBusy, setMediaBusy] = useState(false),
    [saveStatus, setSaveStatus] = useState("");
  const [publication,setPublication]=useState<{published:boolean;url:string|null}|null>(null);
  const [publicationNotice,setPublicationNotice]=useState("");
  const [publicationBusy,setPublicationBusy]=useState(false);
  useEffect(()=>{if(new URLSearchParams(location.search).get("edit")==="1")setEditing(true)},[]);
  useEffect(()=>{const refresh=()=>{void fetch("/api/admin/catalog-publication",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(setPublication).catch(()=>{});};refresh();window.addEventListener("owner-data-changed",refresh);return()=>window.removeEventListener("owner-data-changed",refresh);},[]);
  async function changePublication(enabled:boolean){
    setPublicationBusy(true);setPublicationNotice("");
    try{const r=await fetch("/api/admin/catalog-publication",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({enabled})});const data=await r.json();if(!r.ok)throw Error(data.error);setPublication(data);setPublicationNotice(enabled?"เผยแพร่แค็ตตาล็อกทดสอบแล้ว":"ปิดลิงก์สาธารณะแล้ว");}
    catch(e){setPublicationNotice(e instanceof Error?e.message:"บันทึกไม่สำเร็จ")}finally{setPublicationBusy(false)}
  }
  async function copyPublic(){if(!publication?.url)return;try{await navigator.clipboard.writeText(publication.url);setPublicationNotice("คัดลอกลิงก์แล้ว")}catch{setPublicationNotice(publication.url)}}
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/business-catalog?template=make-to-order", {
        cache: "no-store",
      }),
      fetch("/api/admin/business-sandbox?template=make-to-order", {
        cache: "no-store",
      }),
    ])
      .then(async ([a, b]) => {
        if (!a.ok || !b.ok) throw Error("โหลดข้อมูลที่บันทึกไม่สำเร็จ");
        const { data, updatedAt } = (await a.json()) as {
          data: Catalog;
          updatedAt: string | null;
        };
        const profile = (await b.json()).data as Record<string, string>;
        if (active) {
          const projected = projectCustomerCatalog(data, profile);
          setCatalog(projected);
          setSettings(projected.presentation);
          setUpdatedAt(updatedAt);
          setLineId(profile.contact_line || "");
          setStatus("");
        }
      })
      .catch((e) => {
        if (active) setStatus(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function savePresentation() {
    if (mediaBusy || saving) return;
    if (!settings || !validateCatalogPresentation(settings)) {
      setSaveStatus("กรุณากรอกหัวเรื่องให้ครบ และตรวจความยาวข้อความ");
      return;
    }
    setSaving(true);
    setSaveStatus("กำลังบันทึก…");
    try {
      const res = await fetch(
        "/api/admin/business-catalog?template=make-to-order",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ settings, expectedUpdatedAt: updatedAt }),
        },
      );
      const body = await res.json();
      if (!res.ok) throw Error(body.error);
      setUpdatedAt(body.updatedAt);
      setCatalog((c) => (c ? { ...c, presentation: settings } : c));
      setSaveStatus("บันทึกการตั้งค่าแล้ว");
      setEditing(false);
    } catch (e) {
      setSaveStatus(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className={full ? "customer-preview-full" : "catalog-workspace"}>
      <header
        className={
          full ? "catalog-heading" : "catalog-heading catalog-sticky-heading"
        }
      >
        <h1>{full ? "มุมมองลูกค้า" : "แค็ตตาล็อกสินค้า"}</h1>
        <div className="catalog-row-actions">
          {!full &&
            (editing ? (
              <button
                className="pin-primary"
                disabled={saving || mediaBusy || !updatedAt}
                onClick={() => void savePresentation()}
              >
                บันทึกการตั้งค่าแค็ตตาล็อก
              </button>
            ) : (
              <button
                className="pin-secondary"
                disabled={!catalog}
                aria-expanded={editing}
                onClick={() => setEditing((v) => !v)}
              >
                ตั้งค่าแค็ตตาล็อก
              </button>
            ))}
          {full ? (
            <Link
              className="pin-secondary"
              href="/admin/business-showcase-preview"
            >
              กลับหน้า Owner
            </Link>
          ) : (
            <Link
              className="pin-primary"
              href="/admin/customer-catalog-preview"
            >
              ดูตัวอย่างในมุมมองลูกค้า
            </Link>
          )}
          <button className="pin-secondary" disabled={!publication?.published} onClick={()=>void copyPublic()}>คัดลอกลิงก์ลูกค้า</button>
          {!full&&publication&&<button className="pin-secondary" disabled={publicationBusy} onClick={()=>void changePublication(!publication.published)}>{publication.published?"หยุดเผยแพร่":"เผยแพร่แค็ตตาล็อกทดสอบ"}</button>}
        </div>
      </header>
      <p className="customer-preview-notice">
        {publication?.published&&publication.url?<>เผยแพร่แค็ตตาล็อกทดสอบแล้ว · <a href={publication.url} target="_blank" rel="noreferrer">เปิดลิงก์ลูกค้า</a> · Synapse Test</>:"ตัวอย่างสำหรับ Owner เท่านั้น · ยังไม่เผยแพร่"}
        {publicationNotice&&<> · {publicationNotice}</>}
      </p>
      {!full && editing && settings && (
        <section className="catalog-panel">
          <div className="catalog-panel-title">
            <div>
              <h2>ตั้งค่าแค็ตตาล็อก</h2>
              <p>
                แก้แล้วเห็นผลในตัวอย่างด้านล่างทันที
                กดบันทึกเพื่อใช้ในมุมมองลูกค้า
              </p>
            </div>
          </div>
          {catalog && (
            <CatalogHeroField
              products={catalog.products}
              settings={settings}
              onChange={(heroImage) =>
                setSettings((current) =>
                  current ? { ...current, heroImage } : current,
                )
              }
              onBusy={setMediaBusy}
            />
          )}
          <div className="catalog-fields">
            {presentationFields.map((f) => (
              <label className="profile-field" key={f.key}>
                <span>{f.label}</span>
                <textarea
                  rows={f.key === "heroSummary" ? 4 : 2}
                  maxLength={f.limit}
                  value={settings[f.key]}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSettings((current) =>
                      current ? { ...current, [f.key]: value } : current,
                    );
                  }}
                />
              </label>
            ))}
          </div>
          <p>
            AI ผู้ช่วยจะเสนอข้อความจากข้อมูลแบรนด์ให้ Owner
            ตรวจแก้และยืนยันก่อนบันทึก เมื่อเชื่อมโมเดลจริง
          </p>
          <button
            className="pin-secondary"
            disabled={mediaBusy || saving}
            onClick={() => {
              setSettings(catalog!.presentation);
              setEditing(false);
              setSaveStatus("");
            }}
          >
            ยกเลิกการแก้ไข
          </button>
        </section>
      )}
      {saveStatus && <p role="status">{saveStatus}</p>}
      {catalog ? (
        <CustomerCatalogView
          catalog={
            !full && editing && settings
              ? { ...catalog, presentation: settings }
              : catalog
          }
          lineId={lineId}
          preview
        />
      ) : (
        <p role="status">{status}</p>
      )}
    </div>
  );
}
