import {recordAssistantReceipt} from "@/lib/owner-assistant-delivery";
import {testServer} from "@/lib/ai/test-server";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import {
  emptyCatalog,
  validateCatalog,
  validateProductChanges,
  type Catalog,
} from "@/lib/business-catalog";
import { validateCatalogPresentation } from "@/lib/catalog-presentation";
import { catalogImageBucket } from "@/lib/catalog-media";
import { readSandboxTemplate } from "@/lib/business-template-sandbox";
export const dynamic = "force-dynamic";
async function context(request: Request) {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) return null;
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (
    error ||
    !data.user ||
    data.user.email?.trim().toLowerCase() !==
      process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()
  )
    return null;
  return {
    client,
    owner: data.user.id,
    template: readSandboxTemplate(request.url),
  };
}
export async function GET(request: Request) {
  const ctx = await context(request);
  if (!ctx)
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  if (!ctx.template)
    return Response.json({ error: "ไม่พบแม่แบบ" }, { status: 400 });
  const { data, error } = await ctx.client
    .from("business_catalog_template_sandbox")
    .select("data,updated_at")
    .eq("owner_id", ctx.owner)
    .eq("template_id", ctx.template)
    .maybeSingle();
  if (error)
    return Response.json({ error: "โหลดแคตตาล็อกไม่สำเร็จ" }, { status: 500 });
  return Response.json({
    data: data?.data ?? emptyCatalog(),
    updatedAt: data?.updated_at ?? null,
  });
}
export async function PUT(request: Request) {
  const ctx = await context(request);
  if (!ctx)
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  if (!ctx.template)
    return Response.json({ error: "ไม่พบแม่แบบ" }, { status: 400 });
  let input: unknown;
  try {
    const text = await request.text();
    if (text.length > 1_000_000)
      return Response.json({ error: "ข้อมูลใหญ่เกินกำหนด" }, { status: 400 });
    input = JSON.parse(text);
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  const version=input&&typeof input==="object"&&"expectedUpdatedAt" in input?input.expectedUpdatedAt:undefined;
  const receipt=input&&typeof input==="object"&&"assistantImageReceipt" in input?input.assistantImageReceipt:undefined;
  if(input&&typeof input==="object"&&"assistantImageReceipt" in input)delete (input as Record<string,unknown>).assistantImageReceipt;
  if(input&&typeof input==="object"&&"expectedUpdatedAt" in input)delete (input as Record<string,unknown>).expectedUpdatedAt;
  const validation = validateCatalog(input);
  if (validation) return Response.json({ error: validation }, { status: 400 });
  const rawCatalog = input as Catalog;
  const catalog = {
    ...rawCatalog,
    products: rawCatalog.products.map((p) => ({
      ...p,
      offers: p.offers.map((o) => (o.tiers.length ? { ...o, moq: "" } : o)),
    })),
  };
  const ids = (c: Catalog) =>
    new Set(
      [
        ...c.products,
        ...c.materials,
        ...(c.presentation?.heroImage
          ? [{ images: [c.presentation.heroImage] }]
          : []),
      ].flatMap((item) => (item.images ?? []).map((asset) => asset.id)),
    );
  const { data: old, error: lookup } = await ctx.client
    .from("business_catalog_template_sandbox")
    .select("data,updated_at")
    .eq("owner_id", ctx.owner)
    .eq("template_id", ctx.template)
    .maybeSingle();
  if (lookup)
    return Response.json({ error: "ตรวจข้อมูลเดิมไม่สำเร็จ" }, { status: 500 });
  if(version!==undefined&&version!==(old?.updated_at??null))return Response.json({error:"ข้อมูลเปลี่ยนแล้ว กรุณาโหลดใหม่ก่อนบันทึก"},{status:409});
  const changedProductIssue=validateProductChanges(old?.data??emptyCatalog(),catalog);if(changedProductIssue)return Response.json({error:changedProductIssue},{status:400});
  const existing = ids(old?.data ?? emptyCatalog()),
    added = [...ids(catalog)].filter((id) => !existing.has(id));
  if (added.length > 50)
    return Response.json(
      { error: "กรุณาแบ่งบันทึกรูปครั้งละไม่เกิน 50 ภาพ" },
      { status: 400 },
    );
  for (const id of added) {
    const { data, error } = await ctx.client.storage
      .from(catalogImageBucket)
      .list(`${ctx.owner}/${ctx.template}/${id}`, { limit: 5 });
    if (
      error ||
      !["original", "small.webp", "display.webp"].every((name) =>
        data?.some((file) => file.name === name),
      )
    )
      return Response.json(
        { error: "ไม่พบรูปที่อัปโหลดในพื้นที่ของแม่แบบนี้" },
        { status: 400 },
      );
  }

  const updatedAt=new Date().toISOString(),data={...catalog,presentation:old?.data?.presentation??catalog.presentation};
  const row={owner_id:ctx.owner,template_id:ctx.template,data,updated_at:updatedAt};
  const write=old?await ctx.client.from("business_catalog_template_sandbox").update({data,updated_at:updatedAt}).eq("owner_id",ctx.owner).eq("template_id",ctx.template).eq("updated_at",old.updated_at).select("updated_at").maybeSingle():await ctx.client.from("business_catalog_template_sandbox").insert(row).select("updated_at").maybeSingle();
  if(write.error||!write.data)return Response.json({error:"บันทึกไม่สำเร็จหรือข้อมูลเปลี่ยน กรุณาโหลดใหม่"},{status:409});
  let receiptSaved:boolean|undefined;
  if(receipt&&typeof receipt==="object"&&"requestId" in receipt&&"productId" in receipt&&"imageId" in receipt&&typeof receipt.requestId==="string"&&/^[0-9a-f-]{36}$/i.test(receipt.requestId)&&typeof receipt.productId==="string"&&typeof receipt.imageId==="string"){
    const p=data.products.find(p=>p.id===receipt.productId),previous=old?.data?.products?.find((p:{id:string})=>p.id===receipt.productId),db=testServer();
    if(db&&p?.images?.some(i=>i.id===receipt.imageId)&&!previous?.images?.some((i:{id:string})=>i.id===receipt.imageId)&&added.includes(receipt.imageId))receiptSaved=await recordAssistantReceipt(db,ctx.owner,receipt.requestId,"บันทึกแล้ว: "+(previous?"เพิ่มภาพสินค้า ":"สร้างสินค้าพร้อมภาพ ")+p.name);else receiptSaved=false;
  }
  return Response.json({ok:true,updatedAt:write.data.updated_at,receiptSaved});
}

/** Update presentation only; compare the record version and preserve all products/materials. */
export async function PATCH(request: Request) {
  const ctx = await context(request);
  if (!ctx)
    return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  if (!ctx.template)
    return Response.json({ error: "ไม่พบแม่แบบ" }, { status: 400 });
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  if (
    !input ||
    typeof input !== "object" ||
    !("settings" in input) ||
    !validateCatalogPresentation(input.settings)
  )
    return Response.json(
      { error: "กรุณาตรวจการตั้งค่าแค็ตตาล็อก" },
      { status: 400 },
    );
  const { data: current, error: lookup } = await ctx.client
    .from("business_catalog_template_sandbox")
    .select("data,updated_at")
    .eq("owner_id", ctx.owner)
    .eq("template_id", ctx.template)
    .maybeSingle();
  if (lookup)
    return Response.json({ error: "โหลดข้อมูลไม่สำเร็จ" }, { status: 500 });
  if (!current)
    return Response.json(
      { error: "กรุณาบันทึกสินค้าและวัตถุดิบก่อนตั้งค่าแค็ตตาล็อก" },
      { status: 409 },
    );
  if (
    !("expectedUpdatedAt" in input) ||
    input.expectedUpdatedAt !== current.updated_at
  )
    return Response.json(
      { error: "ข้อมูลเปลี่ยนระหว่างแก้ไข กรุณาโหลดใหม่ก่อนบันทึก" },
      { status: 409 },
    );
  const image = input.settings.heroImage;
  if (image) {
    const { data: files, error } = await ctx.client.storage
      .from(catalogImageBucket)
      .list(`${ctx.owner}/${ctx.template}/${image.id}`, { limit: 5 });
    if (
      error ||
      !["original", "small.webp", "display.webp"].every((name) =>
        files?.some((f) => f.name === name),
      )
    )
      return Response.json(
        { error: "ไม่พบภาพหลักที่อัปโหลดในพื้นที่แม่แบบนี้" },
        { status: 400 },
      );
  }
  const updatedAt = new Date().toISOString();
  const { data, error } = await ctx.client
    .from("business_catalog_template_sandbox")
    .update({
      data: { ...current.data, presentation: input.settings },
      updated_at: updatedAt,
    })
    .eq("owner_id", ctx.owner)
    .eq("template_id", ctx.template)
    .eq("updated_at", current.updated_at)
    .select("updated_at")
    .maybeSingle();
  if (error)
    return Response.json(
      { error: "บันทึกการตั้งค่าไม่สำเร็จ" },
      { status: 500 },
    );
  if (!data)
    return Response.json(
      { error: "ข้อมูลเปลี่ยนระหว่างแก้ไข กรุณาโหลดใหม่ก่อนบันทึก" },
      { status: 409 },
    );
  return Response.json({ ok: true, updatedAt: data.updated_at });
}
