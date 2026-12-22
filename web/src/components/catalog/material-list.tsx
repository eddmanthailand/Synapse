import type { ReactNode } from "react";
import {
  type Catalog,
  type Material,
  type MaterialFamily,
  materialDisplayName,
  groupedMaterials,
} from "@/lib/business-catalog";
import { Thumb, Toggle, swatches } from "./catalog-controls";
type Props = {
  catalog: Catalog;
  familyList: ReturnType<typeof groupedMaterials>;
  newMaterial: (family?: MaterialFamily) => void;
  editMaterial: (material: Material) => void;
  materialEditor: ReactNode;
  librarySearch: string;
  setLibrarySearch: (search: string) => void;
  onToggleMaterial: (id: string, enabled: boolean) => void;
};
export default function MaterialList({
  catalog,
  familyList,
  newMaterial,
  editMaterial,
  materialEditor,
  librarySearch,
  setLibrarySearch,
  onToggleMaterial,
}: Props) {
  return (
    <section className="catalog-panel catalog-material-library-list">
      <div className="catalog-panel-title">
        <h2>คลังวัตถุดิบ</h2>
        <button className="pin-primary" onClick={() => newMaterial()}>
          + เพิ่มวัตถุดิบ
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
      {familyList.map((group) => (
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
                <small>
                  {group.family.category} · {group.variants.length} สเปก
                </small>
              </div>
            </div>
            <span>ดูสเปก ›</span>
          </summary>
          <div className="catalog-family-variants">
            {group.variants.map((m) => (
              <article className="catalog-material-row" key={m.id}>
                <Thumb material images={m.images} />
                <div>
                  <strong>{m.name}</strong>
                  <small>{[m.code, m.spec].filter(Boolean).join(" · ")}</small>
                  {swatches(m)}
                  <small>
                    เชื่อม{" "}
                    {
                      catalog.products.filter((p) =>
                        p.materialIds.includes(m.id),
                      ).length
                    }{" "}
                    สินค้า
                  </small>
                </div>
                <div>
                  <Toggle
                    enabled={m.enabled}
                    label={"เปิดใช้งาน " + materialDisplayName(catalog, m)}
                    onChange={(enabled) => onToggleMaterial(m.id, enabled)}
                  />
                  <button
                    className="pin-secondary"
                    onClick={() => editMaterial(m)}
                  >
                    แก้ไขสเปก
                  </button>
                </div>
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
    </section>
  );
}
