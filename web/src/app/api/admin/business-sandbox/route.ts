import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { parseAnnualHolidays } from "@/lib/business-holidays";
import { hoursError, parseBusinessHours } from "@/lib/business-hours";
import { contactFields, contactLink } from "@/lib/business-contact";
import { businessPinError, parseBusinessPin } from "@/lib/business-pin";

export const dynamic = "force-dynamic";
const keys = ["name", "legal_name", "type", "contact", "hours", "hours_weekly", "holiday_calendar", "location", "physical_address", "service_area", "location_latitude", "location_longitude", "story", "brand", "workflow", "proof", "files", "intake", "ai_rules", "privacy", ...contactFields.map(field => field.key)] as const;

async function context() {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) return null;
  const client = await createClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || data.user.email?.trim().toLowerCase() !== process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()) return null;
  return { client, id: data.user.id };
}

export async function GET() {
  const ctx = await context();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  const { data, error } = await ctx.client.from("business_form_sandbox").select("data, updated_at").eq("owner_id", ctx.id).maybeSingle();
  if (error) return Response.json({ error: "โหลดข้อมูลทดสอบไม่สำเร็จ" }, { status: 500 });
  return Response.json({ data: data?.data ?? {}, updatedAt: data?.updated_at ?? null });
}

export async function PUT(request: Request) {
  const ctx = await context();
  if (!ctx) return Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
  let input: unknown;
  try { input = await request.json(); } catch { return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 }); }
  if (!input || typeof input !== "object" || Array.isArray(input)) return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  const source = input as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const key of keys) {
    const value = source[key] ?? "";
    if (typeof value !== "string" || value.length > (key === "holiday_calendar" ? 110000 : 10000)) return Response.json({ error: "ข้อมูลยาวเกินกำหนดหรือไม่ถูกต้อง" }, { status: 400 });
    values[key] = value.trim();
  }
  const annual = parseAnnualHolidays(values.holiday_calendar);
  if (!annual) return Response.json({ error: "ปฏิทินวันหยุดไม่ถูกต้อง" }, { status: 400 });
  values.holiday_calendar = JSON.stringify(annual);
  if (!parseBusinessHours(values.hours_weekly)) return Response.json({ error: hoursError }, { status: 400 });
  for (const field of contactFields) {
    const value = values[field.key];
    if (value.length > 2048 || (value && !contactLink(field.key, value))) return Response.json({ error: `กรุณาตรวจสอบ ${field.label}` }, { status: 400 });
  }
  if (values.location_latitude || values.location_longitude) {
    const pin = parseBusinessPin(values.location_latitude, values.location_longitude);
    if (!pin) return Response.json({ error: businessPinError }, { status: 400 });
    values.location_latitude = pin.latitude;
    values.location_longitude = pin.longitude;
  }
  const { error } = await ctx.client.from("business_form_sandbox").upsert({ owner_id: ctx.id, data: values, updated_at: new Date().toISOString() });
  if (error) return Response.json({ error: "บันทึกข้อมูลทดสอบไม่สำเร็จ" }, { status: 500 });
  return Response.json({ ok: true });
}
