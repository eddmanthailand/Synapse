import InternalCostFields from "./internal-cost-fields"; import type { Dispatch, SetStateAction } from "react";
import type { Catalog, Material, MaterialFamily } from "@/lib/business-catalog";
import {
  CatalogColorField,
  CatalogImagesField,
} from "@/components/catalog-media-fields";
import { Field, Toggle } from "./catalog-controls";

type Props = {
  catalog: Catalog;
  materialDraft: Material;
  familyDraft: MaterialFamily | null;
  setFamilyDraft: (value: MaterialFamily | null) => void;
  setMaterialDraft: Dispatch<SetStateAction<Material | null>>;
  setMediaBusy: (busy: boolean) => void;
  saveMaterial: (link: boolean) => void;
  linkToProduct: boolean;
};
export default function MaterialEditor({
  catalog,
  materialDraft,
  familyDraft,
  setFamilyDraft,
  setMaterialDraft,
  setMediaBusy,
  saveMaterial,
  linkToProduct,
}: Props) {
  return (
    <div className="catalog-material-editor"><InternalCostFields key={"material-"+materialDraft.id} kind="material" id={materialDraft.id} defaultUnit={materialDraft.unit}/>
      <h3>
        {catalog.materials.some((m) => m.id === materialDraft.id)
          ? "แก้ไขวัตถุดิบ"
          : "เพิ่มวัตถุดิบใหม่"}
      </h3>
      <div className="catalog-fields">
        {familyDraft && (
          <>
            <Field
              label="ชื่อวัตถุดิบหลัก"
              value={familyDraft.name}
              onChange={(name) => setFamilyDraft({ ...familyDraft, name })}
            />
            <Field
              label="หมวดวัตถุดิบ"
              value={familyDraft.category}
              onChange={(category) =>
                setFamilyDraft({ ...familyDraft, category })
              }
            />
          </>
        )}
        {(
          [
            ["name", familyDraft ? "ชื่อสเปก" : "ชื่อวัตถุดิบ"],
            ["code", "รหัสสเปก"],
            ["category", "หมวดวัตถุดิบ"],
            ["spec", "สเปก / น้ำหนัก / ความหนา"],
            ["unit", "หน่วย"],
            ["referencePrice", "ราคาอ้างอิง (บาท)"],
          ] as const
        )
          .filter(([key]) => !familyDraft || key !== "category")
          .map(([key, label]) => (
            <Field
              key={key}
              label={label}
              value={materialDraft[key]}
              onChange={(value) =>
                setMaterialDraft({ ...materialDraft, [key]: value })
              }
            />
          ))}
      </div>
      <CatalogImagesField
        images={materialDraft.images ?? []}
        onBusy={setMediaBusy}
        onChange={(images) =>
          setMaterialDraft((current) =>
            current?.id === materialDraft.id ? { ...current, images } : current,
          )
        }
      />
      <CatalogColorField
        key={materialDraft.id}
        targetName={
          familyDraft
            ? familyDraft.name + " · " + materialDraft.name
            : materialDraft.name
        }
        label="สีที่มีจริง"
        colors={materialDraft.colors}
        hexes={materialDraft.colorHex ?? {}}
        onChange={(colors, colorHex) =>
          setMaterialDraft({ ...materialDraft, colors, colorHex })
        }
      />
      <Toggle
        enabled={materialDraft.enabled}
        label="เปิดใช้งานวัตถุดิบ"
        onChange={(enabled) => setMaterialDraft({ ...materialDraft, enabled })}
      />
      <div className="catalog-row-actions">
        <button
          type="button"
          className="pin-secondary"
          onClick={() => setMaterialDraft(null)}
        >
          ยกเลิก
        </button>
        <button
          type="button"
          className="pin-primary"
          onClick={() => saveMaterial(linkToProduct)}
        >
          {linkToProduct ? "บันทึกและผูกกับสินค้า" : "บันทึกวัตถุดิบ"}
        </button>
      </div>
    </div>
  );
}
