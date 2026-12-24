import {shopResponseKeys,validShopResponseSetting} from "@/lib/ai/shop-response-settings";
import {reserveStorage,quotaErrorResponse} from "@/lib/owner-storage";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { isLogoMime, logoBucket, logoError, logoSizeFor, webpDimensions, matchesLogoMagic, maxLogoBytes, parseLogoAsset, validLogoDimensions, type LogoAsset } from "@/lib/business-logo";
import { parseAnnualHolidays } from "@/lib/business-holidays";
import { hoursError, parseBusinessHours } from "@/lib/business-hours";
import { readSandboxTemplate } from "@/lib/business-template-sandbox";
import { brandFieldKeys } from "@/lib/business-brand";
import { contactFields, contactLink } from "@/lib/business-contact";
import { businessPinError, businessPlaceError, parseBusinessPin, parseBusinessPlace } from "@/lib/business-pin";

export const dynamic = "force-dynamic";
const keys = ["name", "legal_name", "type", "contact", "hours", "hours_weekly", "holiday_calendar", "location", "physical_address", "service_area", "location_latitude", "location_longitude", "location_place_id", "story", "brand", "workflow", "proof", "files", "intake", "ai_rules", "privacy", ...shopResponseKeys, ...contactFields.map(field => field.key), ...brandFieldKeys] as const;

async function context() {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) return null;
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !== process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()) return null;
  return { client, id: data.user.id };
}

export async function GET(request: Request) {
  const ctx = await context();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  const template=readSandboxTemplate(request.url);
  if (!template) return Response.json({error:"ไม่พบแม่แบบธุรกิจ"},{status:400});
  const { data, error } = await ctx.client.from("business_form_template_sandbox").select("data, updated_at").eq("owner_id", ctx.id).eq("template_id",template).maybeSingle();
  if (error) return Response.json({ error: "โหลดข้อมูลทดสอบไม่สำเร็จ" }, { status: 500 });
  return Response.json({ data: data?.data ?? {}, updatedAt: data?.updated_at ?? null });
}

export async function PUT(request: Request) {
  const ctx = await context();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  const template=readSandboxTemplate(request.url);
  if (!template) return Response.json({error:"ไม่พบแม่แบบธุรกิจ"},{status:400});
  let input: unknown;
  let upload: FormData | null = null;
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      upload = await request.formData();
      input = JSON.parse(String(upload.get("values") ?? ""));
    } else input = await request.json();
  } catch { return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  const source = input as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const key of keys) {
    const value = source[key] ?? "";
    if (typeof value !== "string" || value.length > (key === "holiday_calendar" ? 110000 : 10000)) return Response.json({ error: "ข้อมูลยาวเกินกำหนดหรือไม่ถูกต้อง" }, { status: 400 });
    values[key] = value.trim();
  }
  for(const key of shopResponseKeys)if(!validShopResponseSetting(key,values[key]))return Response.json({error:"ตัวเลือกการตอบไม่ถูกต้อง"},{status:400});
  const annual = parseAnnualHolidays(values.holiday_calendar);
  if (!annual) return Response.json({ error: "ปฏิทินวันหยุดไม่ถูกต้อง" }, { status: 400 });
  values.holiday_calendar = JSON.stringify(annual);
  if (!parseBusinessHours(values.hours_weekly)) return Response.json({ error: hoursError }, { status: 400 });
  for (const field of contactFields) {
    const value = values[field.key];
    if (value.length > 2048 || (value && !contactLink(field.key, value))) return Response.json({ error: `กรุณาตรวจสอบ ${field.label}` }, { status: 400 });
  }
  if (values.location_place_id) {
    const place = parseBusinessPlace(values.location_place_id);
    if (!place || values.location_latitude || values.location_longitude) return Response.json({ error: businessPlaceError }, { status: 400 });
    values.location_place_id = place.placeId;
  } else if (values.location_latitude || values.location_longitude) {
    const pin = parseBusinessPin(values.location_latitude, values.location_longitude);
    if (!pin) return Response.json({ error: businessPinError }, { status: 400 });
    values.location_latitude = pin.latitude;
    values.location_longitude = pin.longitude;
  }
  const {data: previous, error: logoLookupError} = await ctx.client.from("business_form_template_sandbox").select("data,updated_at").eq("owner_id",ctx.id).eq("template_id",template).maybeSingle();
  if (logoLookupError) return Response.json({error:"ตรวจข้อมูลเดิมไม่สำเร็จ"},{status:500});
  if(Object.hasOwn(source,"expectedUpdatedAt")&&source.expectedUpdatedAt!==(previous?.updated_at??null))return Response.json({error:"ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่ก่อนบันทึก"},{status:409});
  const existingLogo=parseLogoAsset(previous?.data?.logo_asset);
  let savedLogo=source.remove_logo===true ? null : existingLogo;
  const uploadedPaths: string[] = [];
  if (upload) {
    const original=upload.get("original"), small=upload.get("small"), display=upload.get("display");
    const width=Number(upload.get("width")), height=Number(upload.get("height"));
    if (!(original instanceof File) || !(small instanceof File) || !(display instanceof File) ||
      !isLogoMime(original.type) || small.type!=="image/webp" || display.type!=="image/webp" ||
      !validLogoDimensions(width,height) || [original,small,display].some(file=>!file.size || file.size>maxLogoBytes) ||
      !matchesLogoMagic(new Uint8Array(await original.arrayBuffer()),original.type) ||
      !matchesLogoMagic(new Uint8Array(await small.arrayBuffer()),"image/webp") ||
      !matchesLogoMagic(new Uint8Array(await display.arrayBuffer()),"image/webp")) return Response.json({error:logoError},{status:400});
    for (const [file,max] of [[small,160],[display,960]] as const) {
      const actual=webpDimensions(new Uint8Array(await file.arrayBuffer()));
      const expected=logoSizeFor(width,height,max);
      if (!actual || actual.width!==expected.width || actual.height!==expected.height) return Response.json({error:"ขนาดรูป WebP ไม่ตรงกับสัดส่วนเดิม"},{status:400});
    }
    let reservation;try{reservation=await reserveStorage(ctx.id,[original,small,display]);}catch(e){return quotaErrorResponse(e);}
    try{
    const asset: LogoAsset={id:crypto.randomUUID(),originalMime:original.type,width,height};
    const prefix=`${ctx.id}/${asset.id}/`;
    const files=[["original",original,original.type==="image/svg+xml"?"application/octet-stream":original.type],["small.webp",small,"image/webp"],["display.webp",display,"image/webp"]] as const;
    for (const [name,file,contentType] of files) {
      const path=prefix+name;uploadedPaths.push(path);
      const {error: uploadError}=await reservation.db.storage.from(logoBucket).upload(path,file,{contentType,upsert:false,cacheControl:"0"});
      if (uploadError) throw Error("upload failed");
    }
    savedLogo=asset;
    }catch{
      if(uploadedPaths.length)try{await reservation.db.storage.from(logoBucket).remove(uploadedPaths)}catch{/* objects remain counted if cleanup fails */}
      return Response.json({error:"เก็บโลโก้ไม่สำเร็จ กรุณาตรวจพื้นที่จัดเก็บ"},{status:500});
    }finally{await reservation.release()}
  }
  values.logo_asset=savedLogo?JSON.stringify(savedLogo):"";
  const updatedAt=new Date().toISOString(),row={owner_id:ctx.id,template_id:template,data:{...(previous?.data??{}),...values},updated_at:updatedAt};
  let savedVersion:string;
  try{
    const write=previous?await ctx.client.from("business_form_template_sandbox").update({data:row.data,updated_at:updatedAt}).eq("owner_id",ctx.id).eq("template_id",template).eq("updated_at",previous.updated_at).select("updated_at").maybeSingle():await ctx.client.from("business_form_template_sandbox").insert(row).select("updated_at").maybeSingle();
    if(write.error||!write.data?.updated_at)throw Error("profile write failed");
    savedVersion=write.data.updated_at;
  }catch{
    // A transport failure can occur after the row commits. Verify the new asset
    // is not referenced before cleaning up; uncertain objects remain charged.
    if(uploadedPaths.length)try{
      const current=await ctx.client.from("business_form_template_sandbox").select("data").eq("owner_id",ctx.id).eq("template_id",template).maybeSingle();
      if(!current.error&&parseLogoAsset(current.data?.data?.logo_asset)?.id!==savedLogo?.id)
        await ctx.client.storage.from(logoBucket).remove(uploadedPaths);
    }catch{/* failed or uncertain cleanup still consumes quota */}
    return Response.json({error:"บันทึกข้อมูลทดสอบไม่สำเร็จ"},{status:500});
  }
  return Response.json({ ok: true, logoAsset: values.logo_asset,updatedAt:savedVersion });
}
