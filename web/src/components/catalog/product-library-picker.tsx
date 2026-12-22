import type { Dispatch, SetStateAction, ReactNode } from "react";
import CatalogDecorationLibrary from "@/components/catalog-decoration-library";
import {
  type Catalog,
  type Product,
  type Material,
  type MaterialFamily,
  groupedMaterials,
} from "@/lib/business-catalog";
import { Thumb, swatches } from "./catalog-controls";

type Props = {
  catalog: Catalog;
  product: Product;
  libraryView: "materials" | "decorations";
  setLibraryView: (view: "materials" | "decorations") => void;
  setCatalog: Dispatch<SetStateAction<Catalog>>;
  setStatus: (status: string) => void;
  newMaterial: (family?: MaterialFamily) => void;
  materialEditor: ReactNode;
  librarySearch: string;
  setLibrarySearch: (search: string) => void;
  category: string;
  setCategory: (category: string) => void;
  categories: string[];
  selectedOnly: boolean;
  setSelectedOnly: (value: boolean) => void;
  library: Material[];
  addMaterialLink: (product: Product, material: Material) => void;
};
export default function ProductLibraryPicker({
  catalog,
  product,
  libraryView,
  setLibraryView,
  setCatalog,
  setStatus,
  newMaterial,
  materialEditor,
  librarySearch,
  setLibrarySearch,
  category,
  setCategory,
  categories,
  selectedOnly,
  setSelectedOnly,
  library,
  addMaterialLink,
}: Props) {
  return (
    <aside className="catalog-panel catalog-library">
      <nav
        className="sandbox-section-nav catalog-library-tabs"
        aria-label="เลือกคลัง"
      >
        <button
          aria-pressed={libraryView === "materials"}
          onClick={() => setLibraryView("materials")}
        >
          วัตถุดิบ
        </button>
        <button
          aria-pressed={libraryView === "decorations"}
          onClick={() => setLibraryView("decorations")}
        >
          งานตกแต่ง
        </button>
      </nav>
      {libraryView === "decorations" ? (
        <CatalogDecorationLibrary
          catalog={catalog}
          product={product}
          onChange={setCatalog}
          onStatus={setStatus}
        />
      ) : (
        <>
          <div className="catalog-panel-title">
            <div>
              <h2>คลังวัตถุดิบ</h2>
              <p>ค้นหาสเปกแล้วผูกกับสินค้าได้ทันที</p>
            </div>
            <button className="pin-secondary" onClick={() => newMaterial()}>
              + ใหม่
            </button>
          </div>
          {materialEditor}
          <input
            className="catalog-search"
            aria-label="ค้นหาวัตถุดิบ"
            placeholder="ค้นหาชื่อ รหัส สี หรือชนิดผ้า"
            value={librarySearch}
            onChange={(e) => setLibrarySearch(e.target.value)}
          />
          <div className="catalog-library-filters">
            <select
              aria-label="กรองหมวดวัตถุดิบ"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">ทุกหมวด</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <label>
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => setSelectedOnly(e.target.checked)}
              />{" "}
              เฉพาะที่เลือก
            </label>
          </div>
          {groupedMaterials(catalog, library).map((group) => (
            <details
              className="catalog-material-family"
              key={group.family.id}
              open={librarySearch ? true : undefined}
            >
              <summary>
                <div className="catalog-family-title">
                  <Thumb material images={group.variants[0]?.images} />
                  <div>
                    <strong>{group.family.name}</strong>
                    <small>{group.variants.length} สเปก</small>
                  </div>
                </div>
                <span>เลือก ›</span>
              </summary>
              <div className="catalog-family-variants">
                {group.variants.map((m) => (
                  <article
                    className="catalog-material-row catalog-library-variant"
                    key={m.id}
                  >
                    <div className="catalog-library-variant-head">
                      <Thumb material images={m.images} />
                      <div>
                        <strong>{m.name}</strong>
                        <small>{m.code}</small>
                      </div>
                      <button
                        className="pin-secondary"
                        disabled={
                          !m.enabled || product.materialIds.includes(m.id)
                        }
                        onClick={() => addMaterialLink(product, m)}
                      >
                        {product.materialIds.includes(m.id)
                          ? "✓ ผูกแล้ว"
                          : "ผูกกับสินค้า"}
                      </button>
                    </div>
                    {m.spec && (
                      <p className="catalog-library-variant-spec">{m.spec}</p>
                    )}
                    {swatches(m)}
                    {!m.enabled && (
                      <small className="pin-error">ปิดใช้งาน</small>
                    )}
                  </article>
                ))}
                {!group.legacy && (
                  <button
                    className="pin-secondary"
                    onClick={() => newMaterial(group.family)}
                  >
                    + เพิ่มสเปก
                  </button>
                )}
              </div>
            </details>
          ))}
          {!library.length && <p>ไม่พบวัตถุดิบที่ตรงกับการค้นหา</p>}
        </>
      )}
    </aside>
  );
}
