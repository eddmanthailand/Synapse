import type { Product } from "@/lib/business-catalog";
import { Thumb, Toggle, swatches } from "./catalog-controls";
type Props = {
  filtered: Product[];
  search: string;
  setSearch: (search: string) => void;
  addProduct: () => void;
  modifyProduct: (product: Product) => void;
  onEditProduct: (id: string) => void;
};
export default function ProductList({
  filtered,
  search,
  setSearch,
  addProduct,
  modifyProduct,
  onEditProduct,
}: Props) {
  return (
    <section className="catalog-panel">
      <div className="catalog-panel-title">
        <h2>รายการสินค้า</h2>
        <button className="pin-primary" onClick={addProduct}>
          + เพิ่มสินค้า
        </button>
      </div>
      <input
        className="catalog-search"
        aria-label="ค้นหาสินค้า"
        placeholder="ค้นหาชื่อหรือรหัสสินค้า"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="catalog-product-grid">
        {filtered.map((p) => (
          <article className="catalog-product-card" key={p.id}>
            <Thumb images={p.images} />
            <div>
              <span className="catalog-code">{p.code || "ยังไม่ระบุรหัส"}</span>
              <h3>{p.name || "สินค้าใหม่"}</h3>
              <p>
                {p.sizes.length} ไซซ์ · {p.materialIds.length} วัตถุดิบ
              </p>
              {p.colors.length ? swatches(p) : <p>ยังไม่ระบุสี</p>}
            </div>
            <Toggle
              enabled={p.enabled}
              label={"เปิดใช้งาน " + p.name}
              onChange={(enabled) => modifyProduct({ ...p, enabled })}
            />
            <button
              className="pin-secondary"
              onClick={() => onEditProduct(p.id)}
            >
              แก้ไขสินค้า
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
