import InternalCostFields from "./internal-cost-fields"; import { useConfirmAction } from "@/components/confirm-action";
import {
  CatalogColorField,
  CatalogImagesField,
} from "@/components/catalog-media-fields";
import { decorationRuleLabel } from "@/lib/catalog-decoration";
import {
  type Catalog,
  type Product,
  type Offer,
  type MaterialRole,
  materialRoles,
  materialRoleLabels,
  availableProductColors,
  materialDisplayName,
  shippingPolicies,
  shippingPolicyLabels,
  quoteShipping,
  type ShippingPolicy,
} from "@/lib/business-catalog";
import type { CatalogImage } from "@/lib/catalog-media";
import { Field, Toggle, Thumb } from "./catalog-controls";
import ProductPricingSection from "./product-pricing-section";

type Props = {
  catalog: Catalog;
  product: Product;
  onBack: () => void;
  onImages: (images: CatalogImage[]) => void;
  setMediaBusy: (busy: boolean) => void;
  modifyProduct: (product: Product) => void;
  changePairs: (product: Product, patch: Partial<Product>) => void;
  removeSize: (product: Product, id: string) => void;
  setMaterialRole: (
    product: Product,
    id: string,
    role: MaterialRole | "",
  ) => void;
  unlinkMaterial: (product: Product, id: string) => void;
  onOpenDecorations: () => void;
  openOffer: string | null;
  setOpenOffer: (key: string | null) => void;
  changeOffer: (product: Product, offer: Offer) => void;
};
export default function ProductEditor({
  catalog,
  product,
  onBack,
  onImages,
  setMediaBusy,
  modifyProduct,
  changePairs,
  removeSize,
  setMaterialRole,
  unlinkMaterial,
  onOpenDecorations,
  openOffer,
  setOpenOffer,
  changeOffer,
}: Props) {
  const confirm = useConfirmAction();
  return (
    <div className="catalog-main"><InternalCostFields key={"product-"+product.id} kind="product" id={product.id} defaultUnit="ชิ้น"/>
      <section className="catalog-panel">
        <div className="catalog-panel-title">
          <button className="pin-secondary" onClick={onBack}>
            ← รายการสินค้า
          </button>
          <Toggle
            enabled={product.enabled}
            label="เปิดใช้งานสินค้า"
            onChange={(enabled) => modifyProduct({ ...product, enabled })}
          />
        </div>
        <h2>{product.name || "เพิ่มสินค้าใหม่"}</h2>
        <div className="catalog-fields">
          <Field
            ownerField="product:name"
            label="ชื่อสินค้า"
            value={product.name}
            onChange={(name) => modifyProduct({ ...product, name })}
          />
          <Field
            ownerField="product:code"
            label="รหัสสินค้า"
            value={product.code}
            onChange={(code) => modifyProduct({ ...product, code })}
          />
        </div>
        <label className="profile-field" data-owner-field="product:description">
          <span>รายละเอียดสินค้า</span>
          <textarea
            rows={3}
            value={product.description}
            onChange={(e) =>
              modifyProduct({ ...product, description: e.target.value })
            }
          />
        </label>
        <CatalogImagesField
          images={product.images ?? []}
          onBusy={setMediaBusy}
          onChange={onImages}
        />
        <CatalogColorField
          key={product.id}
          targetName={product.name}
          label="จำกัดสีตัวเลือกของสินค้า (เว้นว่าง = ตามวัตถุดิบหลัก)"
          colors={product.colors}
          hexes={product.colorHex ?? {}}
          onChange={(colors, colorHex) =>
            modifyProduct({ ...product, colors, colorHex })
          }
        />
      </section>
      <section className="catalog-panel" data-owner-field="product:sizes">
        <div className="catalog-panel-title">
          <div>
            <h2>ไซซ์และขนาด</h2>
            <p>กรอกชื่อไซซ์ ขนาด หรือทั้งสองอย่าง</p>
          </div>
          <button
            className="pin-secondary"
            onClick={() =>
              changePairs(product, {
                sizes: [
                  ...product.sizes,
                  { id: crypto.randomUUID(), label: "", dimensions: "" },
                ],
              })
            }
          >
            + เพิ่มไซซ์
          </button>
        </div>
        {product.sizes.map((s) => (
          <div className="catalog-size-row" key={s.id}>
            <Field
              label="ชื่อไซซ์"
              value={s.label}
              placeholder="เช่น M"
              onChange={(label) =>
                modifyProduct({
                  ...product,
                  sizes: product.sizes.map((x) =>
                    x.id === s.id ? { ...x, label } : x,
                  ),
                })
              }
            />
            <Field
              label="ขนาด"
              value={s.dimensions}
              placeholder="เช่น 30 × 35 ซม."
              onChange={(dimensions) =>
                modifyProduct({
                  ...product,
                  sizes: product.sizes.map((x) =>
                    x.id === s.id ? { ...x, dimensions } : x,
                  ),
                })
              }
            />
            <button
              className="pin-clear"
              onClick={() => removeSize(product, s.id)}
            >
              เอาออก
            </button>
          </div>
        ))}
      </section>
      <section className="catalog-panel" data-owner-field="product:materialIds">
        <div className="catalog-panel-title">
          <div>
            <h2>วัตถุดิบที่เลือก</h2>
            <p>ค้นหาและผูกสเปกจากคลังฝั่งขวา</p>
          </div>
          <span className="catalog-pill">
            {product.materialIds.length} รายการ
          </span>
        </div>
        {product.materialIds.map((id) => {
          const m = catalog.materials.find((x) => x.id === id);
          return (
            m && (
              <article className="catalog-material-row" key={m.id}>
                <Thumb material images={m.images} />
                <div>
                  <strong>{materialDisplayName(catalog, m)}</strong>
                  <small>
                    {[m.spec, ...m.colors].filter(Boolean).join(" · ")}
                  </small>
                  {!m.enabled && (
                    <small className="pin-error">
                      ปิดใช้งาน · ไม่เสนอแก่ลูกค้า
                    </small>
                  )}
                </div>
                <div className="catalog-linked-role">
                  <select
                    aria-label={"ประเภทของ " + materialDisplayName(catalog, m)}
                    value={product.materialRoles[m.id] ?? ""}
                    onChange={(e) =>
                      setMaterialRole(
                        product,
                        m.id,
                        e.target.value as MaterialRole | "",
                      )
                    }
                  >
                    <option value="">เลือกประเภท</option>
                    {materialRoles.map((role) => (
                      <option key={role} value={role}>
                        {materialRoleLabels[role]}
                      </option>
                    ))}
                  </select>
                  {product.materialRoles[m.id] === "primary" && (
                    <small>
                      สีหลัก:{" "}
                      {availableProductColors(product, m).join(" · ") ||
                        "ยังไม่ระบุ"}
                    </small>
                  )}
                  <button
                    className="pin-clear"
                    onClick={() => unlinkMaterial(product, m.id)}
                  >
                    เอาออก
                  </button>
                </div>
              </article>
            )
          );
        })}
      </section>
      <section className="catalog-panel">
        <div className="catalog-panel-title">
          <div>
            <h2>งานตกแต่งที่ผูกกับสินค้า</h2>
            <p>เลือกงานตกแต่งจากคลังฝั่งขวา ไม่รวมราคาอัตโนมัติกับตัวสินค้า</p>
          </div>
          <span className="catalog-pill">
            {product.decorationIds?.length ?? 0} รายการ
          </span>
        </div>
        {(product.decorationIds ?? []).map((id) => {
          const d = (catalog.decorations ?? []).find((x) => x.id === id);
          return (
            d && (
              <article className="catalog-decoration-row" key={id}>
                <div>
                  <strong>{d.name}</strong>
                  {!d.enabled && <p className="pin-error">ปิดใช้งาน</p>}
                  {d.rules.map((r) => (
                    <p key={r.id}>{decorationRuleLabel(r)}</p>
                  ))}
                </div>
                <button
                  className="pin-clear"
                  onClick={() =>
                    confirm(
                      "เอางานตกแต่ง " +
                        d.name +
                        " ออกจากสินค้านี้หรือไม่? รายการในคลังยังอยู่",
                      () =>
                        modifyProduct({
                          ...product,
                          decorationIds: product.decorationIds?.filter(
                            (x) => x !== id,
                          ),
                        }),
                    )
                  }
                >
                  เอาออก
                </button>
              </article>
            )
          );
        })}
        <button className="pin-secondary" onClick={onOpenDecorations}>
          เปิดคลังงานตกแต่ง
        </button>
      </section>
      <section className="catalog-panel">
        <div className="catalog-panel-title">
          <div>
            <h2>เงื่อนไขการขนส่ง</h2>
            <p>ใช้ระบุในร่างใบเสนอราคา ไม่เปลี่ยนราคาสินค้า</p>
          </div>
        </div>
        <div className="catalog-fields">
          <label className="profile-field">
            <span>ราคาสินค้ารวมค่าขนส่งหรือไม่</span>
            <select
              value={
                product.shippingPolicy
                  ? product.shippingPolicy === "included"
                    ? "included"
                    : "excluded"
                  : ""
              }
              onChange={(e) =>
                modifyProduct({
                  ...product,
                  shippingPolicy:
                    e.target.value === "included"
                      ? "included"
                      : e.target.value === "excluded"
                        ? "seller-extra"
                        : undefined,
                })
              }
            >
              <option value="">ยังไม่กำหนด</option>
              <option value="included">รวมค่าขนส่ง</option>
              <option value="excluded">ไม่รวมค่าขนส่ง</option>
            </select>
          </label>
          {product.shippingPolicy && product.shippingPolicy !== "included" && (
            <label className="profile-field">
              <span>ผู้จัดการขนส่ง</span>
              <select
                value={product.shippingPolicy}
                onChange={(e) =>
                  modifyProduct({
                    ...product,
                    shippingPolicy: e.target.value as ShippingPolicy,
                  })
                }
              >
                {shippingPolicies
                  .filter((p) => p !== "included")
                  .map((p) => (
                    <option key={p} value={p}>
                      {shippingPolicyLabels[p]}
                    </option>
                  ))}
              </select>
            </label>
          )}
        </div>
        <p>
          {quoteShipping(product).label}
          {quoteShipping(product).requiresShippingEstimate
            ? " · ต้องยืนยันค่าขนส่งก่อนสรุปยอด"
            : ""}
        </p>
      </section>
      <div data-owner-field="product:offers"><ProductPricingSection
        catalog={catalog}
        product={product}
        openOffer={openOffer}
        setOpenOffer={setOpenOffer}
        changeOffer={changeOffer}
        modifyProduct={modifyProduct}
      /></div>
    </div>
  );
}
