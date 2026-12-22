import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { readSandboxTemplate } from "@/lib/business-template-sandbox";
import { isLogoId, logoBucket, parseLogoAsset } from "@/lib/business-logo";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!hasSupabaseConfig() || !process.env.SUPER_ADMIN_EMAIL) return new Response(null,{status:403});
  const client = await createClient();
  const {data,error} = await client.auth.getUser();
  if(error || !data.user || data.user.email?.trim().toLowerCase()!==process.env.SUPER_ADMIN_EMAIL.trim().toLowerCase()) return new Response(null,{status:403});
  const url=new URL(request.url), id=url.searchParams.get("id"), variant=url.searchParams.get("variant"), template=readSandboxTemplate(request.url);
  if (!template || !isLogoId(id) || (variant!=="small" && variant!=="display")) return new Response(null,{status:400});
  const {data:row,error:lookupError}=await client.from("business_form_template_sandbox").select("data").eq("owner_id",data.user.id).eq("template_id",template).maybeSingle();
  if (lookupError || parseLogoAsset(row?.data?.logo_asset)?.id!==id) return new Response(null,{status:404});
  const {data:file,error:downloadError}=await client.storage.from(logoBucket).download(`${data.user.id}/${id}/${variant}.webp`);
  if (downloadError || !file) return new Response(null,{status:404});
  return new Response(file,{headers:{"Content-Type":"image/webp","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
}
