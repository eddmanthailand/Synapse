import { useConfirmAction } from "@/components/confirm-action";
import { Field } from "./catalog-controls";
import {
  type Catalog,
  type Product,
  type Offer,
  type BasePricing,
  productPairs,
  pairKey,
  sizeLabel,
  hasPrice,
  materialDisplayName,
  effectiveMoq,
} from "@/lib/business-catalog";

type Props = {
  catalog: Catalog;
  product: Product;
  openOffer: string | null;
  setOpenOffer: (key: string | null) => void;
  changeOffer: (product: Product, offer: Offer) => void;
  modifyProduct: (product: Product) => void;
};
function PairPricingSection({
  catalog,
  product,
  openOffer,
  setOpenOffer,
  changeOffer,
  baseMode=false,
}: Props & {baseMode?:boolean}) {
  const confirm = useConfirmAction();
  return (
    <section className="catalog-panel">
      <div className="catalog-panel-title">
        <div>
          <h2>{baseMode?"ราคาฐานและ MOQ ตามไซซ์":"ราคาและ MOQ ตามคู่ไซซ์ / วัตถุดิบ"}</h2>
          <p>
            {baseMode?"กำหนดราคาฐานต่อไซซ์ จากนั้นระบบบวกส่วนเพิ่มวัตถุดิบ หากไม่ระบุราคา ให้เจ้าหน้าที่ประเมิน":"กำหนดราคาตามไซซ์และวัตถุดิบหลักเท่านั้น หากไม่มี ให้เจ้าหน้าที่ประเมิน"}
          </p>
        </div>
      </div>
      {productPairs(product).map((o) => {
        const key = pairKey(o),
          size = product.sizes.find((s) => s.id === o.sizeId),
          material = catalog.materials.find((m) => m.id === o.materialId);
        return (
          <div className="catalog-offer" key={key}>
            <button
              className="catalog-offer-heading"
              aria-expanded={key === openOffer}
              onClick={() => setOpenOffer(key === openOffer ? null : key)}
            >
              <div>
                <strong>
                  {size ? sizeLabel(size) || "ไซซ์ใหม่" : "ไม่ระบุไซซ์"}{!baseMode&&<> ·{" "}
                  {material
                    ? materialDisplayName(catalog, material)
                    : "ไม่ระบุวัสดุ"}</>}
                </strong>
                <small>
                  {!product.enabled || material?.enabled === false
                    ? "ปิดใช้งาน"
                    : hasPrice(o)
                      ? "มีราคาอ้างอิง"
                      : "รอประเมินราคา"}
                </small>
              </div>
              <span>{key === openOffer ? "−" : "+"}</span>
            </button>
            {key === openOffer && (
              <div className="catalog-offer-body">
                <div className="catalog-fields">
                  {o.tiers.length ? (
                    <label className="profile-field catalog-field">
                      <span>MOQ (คำนวณจากขั้นราคา)</span>
                      <input
                        aria-label="MOQ (คำนวณจากขั้นราคา)"
                        readOnly
                        value={effectiveMoq(o) ?? ""}
                        placeholder="กรอกจำนวนเริ่มต้นของทุกขั้น"
                      />
                      <small>ใช้จำนวนเริ่มต้นต่ำสุดโดยอัตโนมัติ</small>
                    </label>
                  ) : (
                    <>
                      <Field
                        label="ราคาเริ่มต้น / ชิ้น (บาท)"
                        value={o.price}
                        onChange={(price) =>
                          changeOffer(product, { ...o, price })
                        }
                      />
                      <Field
                        label="MOQ (ไม่บังคับ)"
                        value={o.moq}
                        onChange={(moq) => changeOffer(product, { ...o, moq })}
                      />
                    </>
                  )}
                </div>
                <p>ขั้นราคาไม่บังคับ · หากมีขั้นราคา ระบบไม่เดาราคานอกช่วง</p>
                {o.tiers.map((t, i) => (
                  <div className="catalog-tier-row" key={i}>
                    <Field
                      label="จำนวนเริ่มต้น"
                      value={t.min}
                      onChange={(min) =>
                        changeOffer(product, {
                          ...o,
                          tiers: o.tiers.map((x, j) =>
                            j === i ? { ...x, min } : x,
                          ),
                        })
                      }
                    />
                    <Field
                      label="ถึง (เว้นว่าง = ไม่จำกัด)"
                      value={t.max}
                      onChange={(max) =>
                        changeOffer(product, {
                          ...o,
                          tiers: o.tiers.map((x, j) =>
                            j === i ? { ...x, max } : x,
                          ),
                        })
                      }
                    />
                    <Field
                      label="ราคา/ชิ้น"
                      value={t.price}
                      onChange={(price) =>
                        changeOffer(product, {
                          ...o,
                          tiers: o.tiers.map((x, j) =>
                            j === i ? { ...x, price } : x,
                          ),
                        })
                      }
                    />
                    <button
                      className="pin-clear"
                      onClick={() =>
                        confirm(
                          "ลบขั้นราคานี้หรือไม่? จำนวนขั้นต่ำอาจเปลี่ยนตามขั้นราคาที่เหลือ",
                          () =>
                            changeOffer(product, {
                              ...o,
                              tiers: o.tiers.filter((_, j) => j !== i),
                              moq:
                                o.tiers.length === 1
                                  ? String(effectiveMoq(o) ?? "")
                                  : o.moq,
                            }),
                        )
                      }
                    >
                      ลบ
                    </button>
                  </div>
                ))}
                <button
                  className="pin-secondary"
                  onClick={() =>
                    changeOffer(product, {
                      ...o,
                      tiers: [
                        ...o.tiers,
                        {
                          min: o.tiers.length ? "" : o.moq,
                          max: "",
                          price: o.tiers.length ? "" : o.price,
                        },
                      ],
                    })
                  }
                >
                  + เพิ่มขั้นราคา
                </button>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

export default function ProductPricingSection(props:Props){
 const {catalog,product,modifyProduct}=props,confirm=useConfirmAction();
 const pricing:BasePricing=product.basePricing??{enabled:false,bases:[],surcharges:{}};
 const savePricing=(b:BasePricing)=>modifyProduct({...product,basePricing:b});
 const pseudoProduct:Product={...product,basePricing:undefined,materialIds:[],materialRoles:{},offers:pricing.bases.map(o=>({...o,materialId:null}))};
 const updateBase=(_:Product,o:Offer)=>{
  const base={sizeId:o.sizeId,price:o.price,moq:o.moq,tiers:o.tiers};
  savePricing({...pricing,bases:[...pricing.bases.filter(b=>b.sizeId!==o.sizeId),base]});
 };
 return <>
  <section className="catalog-panel" data-owner-field="product:basePricing">
   <h2>วิธีกำหนดราคาขาย</h2>
   <p>{pricing.enabled?"ราคาฐาน + ส่วนเพิ่มวัตถุดิบ":"ราคาสำเร็จตามคู่ไซซ์และวัตถุดิบ"}</p>
   <button className="pin-secondary" onClick={()=>confirm(pricing.enabled?"กลับไปใช้ราคาสำเร็จเดิมหรือไม่? ราคาฐานที่ตั้งไว้จะยังอยู่":"ใช้ราคาฐานและส่วนเพิ่มแทนราคาสำเร็จเดิมหรือไม่? ราคาสำเร็จเดิมจะยังเก็บไว้ ต้องระบุราคาฐานและส่วนเพิ่มก่อนเสนอราคา",()=>{savePricing({...pricing,enabled:!pricing.enabled});props.setOpenOffer(null);},"ยืนยันเปลี่ยนวิธีคิดราคา","เปลี่ยนวิธีคิดราคา")}>{pricing.enabled?"กลับไปใช้ราคาสำเร็จ":"ใช้ราคาฐาน + ส่วนเพิ่ม"}</button>
   {pricing.enabled&&<><h3>ส่วนเพิ่มของวัตถุดิบหลัก (บาท/ชิ้น)</h3><p>ใส่ 0 ถ้าไม่คิดเพิ่ม เว้นว่างหมายถึงรอประเมินราคา</p><div className="catalog-fields">
   {catalog.materials.filter(m=>product.materialIds.includes(m.id)&&product.materialRoles[m.id]==="primary").map(m=><Field key={m.id} label={materialDisplayName(catalog,m)} value={pricing.surcharges[m.id]??""} onChange={value=>savePricing({...pricing,surcharges:{...pricing.surcharges,[m.id]:value}})}/>)}</div></>}
  </section>
  {pricing.enabled?<><PairPricingSection {...props} product={pseudoProduct} changeOffer={updateBase} baseMode/><section className="catalog-panel"><h2>ราคาขายรวม (ดูอย่างเดียว)</h2>{productPairs(product).map(o=><p key={pairKey(o)}>{product.sizes.find(s=>s.id===o.sizeId)?.label??"มาตรฐาน"} · {catalog.materials.find(m=>m.id===o.materialId)?materialDisplayName(catalog,catalog.materials.find(m=>m.id===o.materialId)!):"ไม่ระบุวัสดุ"}: {o.tiers.length?o.tiers.map(t=>t.min+"–"+(t.max||"ขึ้นไป")+": "+t.price+" บาท").join(" · "):o.price!==""?o.price+" บาท":"รอประเมิน"}</p>)}</section></>:<PairPricingSection {...props}/>}
 </>;
}
