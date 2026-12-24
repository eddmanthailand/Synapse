"use client";
import {prepareDemoCatalog} from "@/lib/catalog-demo-client";
import { useEffect, useRef, useState } from "react";
import { useConfirmAction } from "@/components/confirm-action";
import CatalogDecorationLibrary from "@/components/catalog-decoration-library";
import ProductEditor from "@/components/catalog/product-editor";
import ProductLibraryPicker from "@/components/catalog/product-library-picker";
import MaterialEditor from "@/components/catalog/material-editor";
import MaterialList from "@/components/catalog/material-list";
import ProductList from "@/components/catalog/product-list";
import {
  type Catalog,
  type Product,
  type Material,
  type Offer,
  emptyCatalog,
  emptyProduct,
  emptyMaterial,
  productPairs,
  pairKey,
  sizeLabel,
  hasPrice,
  validateCatalog,
  demoCatalog,
  type MaterialRole,
  type MaterialFamily,
  materialDisplayName,
  groupedMaterials,
} from "@/lib/business-catalog";

import {
  ownerCatalogHarness,
  reviewOwnerCatalog,
} from "@/lib/owner-catalog-harness";
import { prepareBusinessLogo } from "@/lib/business-logo-client";
import {useOwnerAssistantBridge} from "@/lib/owner-assistant-bridge";
import {makeAssistantFields,type AssistantContext} from "@/lib/owner-assistant-context";
const url = "/api/admin/business-catalog?template=make-to-order";
type View = "products" | "materials" | "decorations" | "policy";
export default function BusinessCatalogWorkspace() {
  const confirm = useConfirmAction();
  const [version,setVersion]=useState<string|null>(null);
  const [catalog, setCatalog] = useState<Catalog>(emptyCatalog);
  const workspaceRef = useRef<HTMLDivElement>(null),
    headingRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const workspace = workspaceRef.current,
      heading = headingRef.current;
    if (!workspace || !heading) return;
    const sync = () =>
      workspace.style.setProperty(
        "--catalog-header-height",
        heading.offsetHeight + "px",
      );
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(heading);
    return () => observer.disconnect();
  }, []);
  const [ready, setReady] = useState(false),
    [saving, setSaving] = useState(false),
    [mediaBusy, setMediaBusy] = useState(false),
    [status, setStatus] = useState("กำลังโหลดข้อมูล…");
  const [view, setView] = useState<View>("products"),
    [productId, setProductId] = useState<string | null>(null);
  const [search, setSearch] = useState(""),
    [librarySearch, setLibrarySearch] = useState(""),
    [category, setCategory] = useState(""),
    [selectedOnly, setSelectedOnly] = useState(false);
  const [libraryView, setLibraryView] = useState<"materials" | "decorations">(
      "materials",
    ),
    [editorPane, setEditorPane] = useState<"form" | "library">("form");
  const [showGuide, setShowGuide] = useState(false);
  const [familyDraft, setFamilyDraft] = useState<MaterialFamily | null>(null);
  const [materialDraft, setMaterialDraft] = useState<Material | null>(null),
    [openOffer, setOpenOffer] = useState<string | null>(null);
  useEffect(()=>{const p=new URLSearchParams(location.search),v=p.get("view");if(v&&["products","materials","decorations","policy"].includes(v))setView(v as View);const q=p.get("q");if(q){setSearch(q.slice(0,200));setLibrarySearch(q.slice(0,200));}},[]);
  useEffect(() => {
    let active = true;
    fetch(url, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw Error(body.error);
        if (active) {
          setCatalog(body.data);setVersion(body.updatedAt??null);const params=new URLSearchParams(location.search),product=body.data.products?.find((x:Product)=>x.id===params.get("product")),material=body.data.materials?.find((x:Material)=>x.id===params.get("material"));if(product)setProductId(product.id);if(material)setMaterialDraft(material);
          setReady(true);
          setStatus(
            body.updatedAt
              ? "โหลดข้อมูลที่บันทึกแล้ว"
              : "ยังไม่มีข้อมูลแคตตาล็อก",
          );
        }
      })
      .catch((e) => {
        if (active) setStatus(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const unsavedRef=useRef(false);unsavedRef.current=saving||mediaBusy||!!materialDraft||!!familyDraft||!/^(?:โหลดข้อมูลที่บันทึกแล้ว|ยังไม่มีข้อมูลแคตตาล็อก|บันทึกข้อมูลแคตตาล็อกแล้ว)$/.test(status);
  useEffect(()=>{const guard=(event:Event)=>{if(unsavedRef.current)event.preventDefault();};window.addEventListener("owner-assistant-route-guard",guard);return()=>window.removeEventListener("owner-assistant-route-guard",guard);},[]);
  useEffect(()=>{let active=true;const changed=async()=>{if(unsavedRef.current){setStatus("ผู้ช่วยบันทึกข้อมูลแล้ว กรุณาตรวจร่างก่อนรีเฟรช");return;}try{const r=await fetch(url,{cache:"no-store"}),d=await r.json();if(!r.ok)throw Error();if(!active)return;if(unsavedRef.current){setStatus("ข้อมูลเปลี่ยน กรุณาตรวจร่างก่อนรีเฟรช");return;}setCatalog(d.data);setVersion(d.updatedAt??null);setStatus("โหลดข้อมูลที่บันทึกแล้ว");}catch{if(active)setStatus("ยังอ่านผลล่าสุดไม่ได้ กรุณารีเฟรช");}};window.addEventListener("owner-data-changed",changed);return()=>{active=false;window.removeEventListener("owner-data-changed",changed);};},[]);
  const product = catalog.products.find((p) => p.id === productId);
  const editing = !!product && view === "products";
  const catalogNotes=JSON.stringify({products:catalog.products.slice(0,25).map(p=>({name:p.name,code:p.code,sizes:p.sizes,materials:p.materialIds})),materials:catalog.materials.slice(0,30).map(m=>({id:m.id,name:m.name,spec:m.spec,colors:m.colors})),decorations:catalog.decorations?.slice(0,20).map(d=>({name:d.name,description:d.description})),review:reviewOwnerCatalog(catalog).slice(0,8)}).slice(0,3500);
  const assistantContext:AssistantContext=materialDraft?{kind:"material",target:materialDraft.id,title:"วัตถุดิบ · "+(materialDraft.name||"สเปกใหม่"),fields:makeAssistantFields("material",materialDraft),notes:catalogNotes,priority:2}:editing&&product?{kind:"product",target:product.id,title:"สินค้า · "+(product.name||"สินค้าใหม่"),fields:makeAssistantFields("product",product),notes:JSON.stringify({sizes:product.sizes,materials:product.materialIds,basePricing:product.basePricing,offers:productPairs(product),shipping:product.shippingPolicy}).slice(0,1800)+"\n"+catalogNotes,priority:1}:view==="policy"?{kind:"policy",target:"policy",title:"นโยบายการขาย",fields:makeAssistantFields("policy",catalog.salesPolicy??{}),notes:catalogNotes}: {kind:"catalog",target:"catalog-"+view,title:({products:"รายการสินค้า",materials:"คลังวัตถุดิบ",decorations:"คลังงานตกแต่ง",policy:"นโยบายการขาย"})[view],fields:[],notes:catalogNotes};
  useOwnerAssistantBridge(ready&&!saving&&!mediaBusy?assistantContext:null,patch=>{
    if(materialDraft)setMaterialDraft(d=>d?{...d,...patch}:d);
    else if(editing&&product)setCatalog(c=>({...c,products:c.products.map(p=>p.id===product.id?{...p,...patch}:p)}));
    else if(view==="policy"&&patch.paymentTerms!==undefined)setCatalog(c=>({...c,salesPolicy:{paymentTerms:patch.paymentTerms}}));
    setStatus("AI เติมร่างแล้ว กรุณาตรวจและบันทึกข้อมูล");
  });

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("owner-product-editing", { detail: editing }),
    );
    return () => {
      if (editing)
        window.dispatchEvent(
          new CustomEvent("owner-product-editing", { detail: false }),
        );
    };
  }, [editing]);
  function choosePane(pane: "form" | "library") {
    setEditorPane(pane);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  const mark = () => setStatus("มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก");
  function modifyProduct(p: Product) {
    setCatalog((c) => ({
      ...c,
      products: c.products.map((item) => (item.id === p.id ? p : item)),
    }));
    mark();
  }
  function addProduct() {
    const p = emptyProduct();
    setCatalog((c) => ({ ...c, products: [...c.products, p] }));
    setProductId(p.id);
    setEditorPane("form");
    setView("products");
    setOpenOffer(null);
    mark();
  }
  function changePairs(p: Product, next: Partial<Product>) {
    const updated = { ...p, ...next };
    const valid = new Set(
      productPairs({ ...updated, basePricing:undefined, offers: [] }).map(pairKey),
    );
    modifyProduct({
      ...updated,
      offers: updated.offers.filter((o) => valid.has(pairKey(o))),
      ...(updated.basePricing?{basePricing:{...updated.basePricing,bases:updated.basePricing.bases.filter(b=>updated.sizes.length?updated.sizes.some(s=>s.id===b.sizeId):b.sizeId===null),surcharges:Object.fromEntries(Object.entries(updated.basePricing.surcharges).filter(([id])=>updated.materialIds.includes(id)&&updated.materialRoles[id]==="primary"))}}:{}),
    });
    setOpenOffer(null);
  }
  function removeSize(p: Product, id: string) {
    const size = p.sizes.find((s) => s.id === id);
    confirm(
      "เอาไซซ์ " +
        (size ? sizeLabel(size) : "นี้") +
        " ออกจากสินค้าและลบราคาที่ผูกกับไซซ์นี้หรือไม่?",
      () => changePairs(p, { sizes: p.sizes.filter((s) => s.id !== id) }),
    );
  }
  function unlinkMaterial(p: Product, id: string) {
    const m = catalog.materials.find((x) => x.id === id);
    confirm(
      "เอา " +
        (m ? materialDisplayName(catalog, m) : "วัตถุดิบนี้") +
        " ออกจากสินค้าและราคาที่ผูกไว้หรือไม่? วัตถุดิบในคลังยังอยู่",
      () => {
        const roles = { ...p.materialRoles };
        delete roles[id];
        changePairs(p, {
          materialIds: p.materialIds.filter((x) => x !== id),
          materialRoles: roles,
        });
      },
    );
  }
  function addMaterialLink(p: Product, m: Material) {
    if (!m.enabled || p.materialIds.includes(m.id)) return;
    changePairs(p, {
      materialIds: [...p.materialIds, m.id],
      materialRoles: { ...p.materialRoles, [m.id]: "" },
    });
  }
  function setMaterialRole(p: Product, id: string, role: MaterialRole | "") {
    const change = () =>
      changePairs(p, { materialRoles: { ...p.materialRoles, [id]: role } });
    if (
      p.materialRoles[id] === "primary" &&
      role !== "primary" &&
      (p.offers.some((o) => o.materialId === id && hasPrice(o))||p.basePricing?.surcharges[id]!==undefined)
    ) {
      confirm(
        "การเปลี่ยนประเภทจะเอาราคาที่ผูกกับวัตถุดิบหลักนี้ออก",
        change,
        "ยืนยันการเปลี่ยนประเภท",
        "ยืนยัน",
      );
      return;
    }
    change();
  }
  function changeOffer(p: Product, o: Offer) {
    modifyProduct({
      ...p,
      offers: [
        ...p.offers.filter((item) => pairKey(item) !== pairKey(o)),
        o.tiers.length ? { ...o, moq: "" } : o,
      ],
    });
  }
  function editMaterial(m: Material) {
    setMaterialDraft({ ...m });
    setFamilyDraft(
      (catalog.materialFamilies ?? []).find((f) => f.id === m.familyId) ?? null,
    );
  }
  function newMaterial(family?: MaterialFamily) {
    const f = family ?? { id: crypto.randomUUID(), name: "", category: "" };
    setFamilyDraft({ ...f });
    setMaterialDraft({
      ...emptyMaterial(),
      familyId: f.id,
      category: f.category,
      name: family ? "" : "มาตรฐาน",
    });
  }
  function saveMaterial(link = false) {
    if (mediaBusy) return;
    if (
      !materialDraft?.name.trim() ||
      (familyDraft && !familyDraft.name.trim())
    ) {
      setStatus("กรุณาระบุชื่อวัตถุดิบและสเปก");
      return;
    }
    const m = familyDraft
      ? {
          ...materialDraft,
          familyId: familyDraft.id,
          category: familyDraft.category,
        }
      : materialDraft;
    setCatalog((c) => ({
      ...c,
      materialFamilies: familyDraft
        ? [
            ...(c.materialFamilies ?? []).filter(
              (f) => f.id !== familyDraft.id,
            ),
            familyDraft,
          ]
        : c.materialFamilies,
      materials: (c.materials.some((item) => item.id === m.id)
        ? c.materials.map((item) => (item.id === m.id ? m : item))
        : [...c.materials, m]
      ).map((item) =>
        familyDraft && item.familyId === familyDraft.id
          ? { ...item, category: familyDraft.category }
          : item,
      ),
      products:
        link && product && m.enabled
          ? c.products.map((p) =>
              p.id === product.id
                ? {
                    ...p,
                    materialIds: [...new Set([...p.materialIds, m.id])],
                    materialRoles: {
                      ...p.materialRoles,
                      [m.id]: p.materialRoles[m.id] ?? "",
                    },
                  }
                : p,
            )
          : c.products,
    }));
    setMaterialDraft(null);
    setFamilyDraft(null);
    mark();
  }
  async function loadDemo() {
    if (mediaBusy || catalog.products.length || catalog.materials.length)
      return;
    setMediaBusy(true);
    setStatus("เตรียมข้อมูลและรูปตัวอย่าง…");
    try {
      const demo=await prepareDemoCatalog();
      setCatalog((c) => (c.products.length || c.materials.length ? c : demo));
      mark();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "นำเข้าตัวอย่างไม่สำเร็จ");
    } finally {
      setMediaBusy(false);
    }
  }
  async function save() {
    if (mediaBusy) return;
    const error = validateCatalog(catalog);
    if (error) {
      setStatus(error);
      return;
    }
    setSaving(true);
    setStatus("กำลังบันทึก…");
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({...catalog,expectedUpdatedAt:version}),
      });
      const body = await res.json();
      if (!res.ok) throw Error(body.error);
      setVersion(body.updatedAt??null);setStatus("บันทึกข้อมูลแคตตาล็อกแล้ว");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }
  const categories = Array.from(
    new Set(catalog.materials.map((m) => m.category).filter(Boolean)),
  );
  const matches = (m: Material) =>
    [materialDisplayName(catalog, m), m.code, m.category, m.spec, ...m.colors]
      .join(" ")
      .toLowerCase()
      .includes(librarySearch.toLowerCase());
  const library = catalog.materials.filter(
    (m) =>
      (!category || m.category === category) &&
      (!selectedOnly || product?.materialIds.includes(m.id)) &&
      matches(m),
  );
  const familyList = groupedMaterials(
    catalog,
    catalog.materials.filter(matches),
  );
  const familyTotal = groupedMaterials(catalog).length;
  const filtered = catalog.products.filter((p) =>
    [p.name, p.code, p.description, ...p.colors]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const materialEditor = materialDraft && (
    <MaterialEditor
      catalog={catalog}
      materialDraft={materialDraft}
      familyDraft={familyDraft}
      setFamilyDraft={setFamilyDraft}
      setMaterialDraft={setMaterialDraft}
      setMediaBusy={setMediaBusy}
      saveMaterial={saveMaterial}
      linkToProduct={view === "products" && !!product}
    />
  );
  return (
    <div ref={workspaceRef} className="catalog-workspace">
      <header
        ref={headingRef}
        className="catalog-heading catalog-sticky-heading"
      >
        <h1>สินค้าและวัตถุดิบ</h1>
        <p className="catalog-save-status" role="status">
          {status}
        </p>
        <div className="catalog-row-actions">
          <button
            className="pin-secondary"
            disabled={!ready}
            aria-expanded={showGuide}
            onClick={() => setShowGuide((v) => !v)}
          >
            คำแนะนำการตั้งค่า
          </button>
          <button
            className="pin-secondary"
            disabled={!ready || mediaBusy}
            aria-pressed={view === "policy"}
            onClick={() => {
              setView(view === "policy" ? "products" : "policy");
              setMaterialDraft(null);
            }}
          >
            {view === "policy" ? "← กลับไปสินค้า" : "นโยบายการขาย"}
          </button>
          <button
            className="pin-primary"
            disabled={!ready || saving || mediaBusy}
            aria-label="บันทึกข้อมูล"
            title={status}
            onClick={save}
          >
            {saving
              ? "กำลังบันทึก…"
              : status === "บันทึกข้อมูลแคตตาล็อกแล้ว"
                ? "✓ บันทึกแล้ว"
                : "บันทึกข้อมูล"}
          </button>
        </div>
      </header>

      {showGuide && (
        <section className="catalog-panel">
          <div className="catalog-panel-title">
            <div>
              <h2>คำแนะนำการตั้งค่าสินค้าและวัตถุดิบ</h2>
              <p>ตัวตรวจตาม Harness ของแม่แบบ (ยังไม่เรียกโมเดล AI)</p>
            </div>
            <button
              className="pin-secondary"
              onClick={() => setShowGuide(false)}
            >
              ปิด
            </button>
          </div>
          <ol>
            {ownerCatalogHarness.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <h3>ข้อมูลที่ควรตรวจหรือเติม</h3>
          {reviewOwnerCatalog(catalog).length ? (
            <ul>
              {reviewOwnerCatalog(catalog).map((issue, i) => (
                <li
                  key={i}
                  className={issue.level === "error" ? "pin-error" : undefined}
                >
                  {issue.message}
                </li>
              ))}
            </ul>
          ) : (
            <p>ไม่พบจุดที่ต้องตรวจเพิ่มเติมจากข้อมูลที่กรอก</p>
          )}
          <small>ตัวอย่างถุงดีใช้สอนรูปแบบ ไม่ใช่ราคาและสีจริงของร้าน</small>
        </section>
      )}
      <div className="catalog-tab-bar">
        {view !== "policy" && (
          <nav
            className="sandbox-section-nav catalog-tabs"
            aria-label="เมนูแคตตาล็อก"
          >
            <button
              aria-pressed={view === "products"}
              onClick={() => {
                setView("products");
                setProductId(null);
                setMaterialDraft(null);
              }}
            >
              สินค้า
            </button>
            <button
              aria-pressed={view === "materials"}
              onClick={() => {
                setView("materials");
                setMaterialDraft(null);
              }}
            >
              คลังวัตถุดิบ
            </button>
            <button
              aria-pressed={view === "decorations"}
              onClick={() => {
                setView("decorations");
                setMaterialDraft(null);
              }}
            >
              คลังงานตกแต่ง
            </button>
            {ready && !catalog.products.length && !catalog.materials.length && (
              <button disabled={mediaBusy} onClick={() => void loadDemo()}>
                โหลดข้อมูลร้านถุงดี ตัวอย่าง
              </button>
            )}
          </nav>
        )}
        <div className="catalog-summary">
          <span>
            <strong>{catalog.products.length}</strong> สินค้า
          </span>
          <span>
            <strong>{familyTotal}</strong> วัตถุดิบ · {catalog.materials.length}{" "}
            สเปก
          </span>
          <span>
            <strong>{catalog.products.filter((p) => p.enabled).length}</strong>{" "}
            เปิดใช้งาน
          </span>
        </div>
      </div>
      {!ready ? null : view === "policy" ? (
        <section className="catalog-panel">
          <div className="catalog-panel-title">
            <div>
              <h2>นโยบายการขาย</h2>
              <p>ตั้งครั้งเดียวเพื่อใช้กับสินค้าทุกรายการและร่างใบเสนอราคา</p>
            </div>
          </div>
          <label className="profile-field">
            <span>เงื่อนไขการชำระเงิน</span>
            <textarea
              rows={6}
              maxLength={4000}
              placeholder="เช่น มัดจำ 50% ก่อนเริ่มผลิต และชำระส่วนที่เหลือก่อนจัดส่ง"
              value={catalog.salesPolicy?.paymentTerms ?? ""}
              onChange={(e) => {
                const paymentTerms = e.target.value;
                setCatalog((c) => ({
                  ...c,
                  salesPolicy: { ...c.salesPolicy, paymentTerms },
                }));
                mark();
              }}
            />
          </label>
          <p>ถ้ายังไม่กำหนด ให้ Owner ยืนยันก่อนจัดทำใบเสนอราคาฉบับสุดท้าย</p>
        </section>
      ) : view === "decorations" ? (
        <section className="catalog-panel">
          <CatalogDecorationLibrary
            catalog={catalog}
            onChange={setCatalog}
            onStatus={setStatus}
          />
        </section>
      ) : view === "materials" ? (
        <MaterialList
          catalog={catalog}
          familyList={familyList}
          newMaterial={newMaterial}
          editMaterial={editMaterial}
          materialEditor={materialEditor}
          librarySearch={librarySearch}
          setLibrarySearch={setLibrarySearch}
          onToggleMaterial={(id, enabled) => {
            setCatalog((c) => ({
              ...c,
              materials: c.materials.map((x) =>
                x.id === id ? { ...x, enabled } : x,
              ),
            }));
            mark();
          }}
        />
      ) : !product ? (
        <ProductList
          filtered={filtered}
          search={search}
          setSearch={setSearch}
          addProduct={addProduct}
          modifyProduct={modifyProduct}
          onEditProduct={(id) => {
            setProductId(id);
            setEditorPane("form");
            setOpenOffer(null);
          }}
        />
      ) : (
        <div className="catalog-product-editor">
          <nav
            className="catalog-editor-panes"
            aria-label="เลือกพื้นที่แก้สินค้า"
          >
            <button
              type="button"
              aria-pressed={editorPane === "form"}
              onClick={() => choosePane("form")}
            >
              ฟอร์มสินค้า
            </button>
            <button
              type="button"
              aria-pressed={editorPane === "library"}
              onClick={() => choosePane("library")}
            >
              คลังวัตถุดิบและงานตกแต่ง
            </button>
          </nav>
          <div className="catalog-split" data-pane={editorPane}>
            <ProductEditor
              catalog={catalog}
              product={product}
              onBack={() => {
                setProductId(null);
                setMaterialDraft(null);
              }}
              onImages={(images) => {
                setCatalog((c) => ({
                  ...c,
                  products: c.products.map((p) =>
                    p.id === product.id ? { ...p, images } : p,
                  ),
                }));
                mark();
              }}
              setMediaBusy={setMediaBusy}
              modifyProduct={modifyProduct}
              changePairs={changePairs}
              removeSize={removeSize}
              setMaterialRole={setMaterialRole}
              unlinkMaterial={unlinkMaterial}
              onOpenDecorations={() => {
                setLibraryView("decorations");
                setEditorPane("library");
              }}
              openOffer={openOffer}
              setOpenOffer={setOpenOffer}
              changeOffer={changeOffer}
            />
            <ProductLibraryPicker
              catalog={catalog}
              product={product}
              libraryView={libraryView}
              setLibraryView={setLibraryView}
              setCatalog={setCatalog}
              setStatus={setStatus}
              newMaterial={newMaterial}
              materialEditor={materialEditor}
              librarySearch={librarySearch}
              setLibrarySearch={setLibrarySearch}
              category={category}
              setCategory={setCategory}
              categories={categories}
              selectedOnly={selectedOnly}
              setSelectedOnly={setSelectedOnly}
              library={library}
              addMaterialLink={addMaterialLink}
            />
          </div>
        </div>
      )}
    </div>
  );
}
