import { createHash, randomBytes } from "node:crypto";
import {webSessionSeconds} from "./validation";
import {cookies} from "next/headers";
import {publishedTestCatalog,testCatalogOrigin,testCatalogPath} from "@/lib/catalog/public-test";
export const SESSION="__Host-synapse_web_chat";
export const LOGIN="__Host-synapse_web_chat_login";
export const sessionSeconds=webSessionSeconds;
export const sha=(value:string)=>createHash("sha256").update(value).digest("hex");
export const random=()=>randomBytes(32).toString("base64url");
export const cookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/"};
// Only the explicitly configured loopback development server may use the local redirect.
// Production ignores this setting; never derive the OAuth callback from a request Host.
export const webChatOrigin=process.env.NODE_ENV==="development" && process.env.SYNAPSE_LOCAL_CATALOG_ORIGIN==="http://localhost:3000"?"http://localhost:3000":testCatalogOrigin;
export const callbackUrl=webChatOrigin+"/api/catalog/web-chat/callback";
export function lineConfig(){
 const id=process.env.SYNAPSE_WEB_LINE_CHANNEL_ID,secret=process.env.SYNAPSE_WEB_LINE_CHANNEL_SECRET;
 return process.env.SYNAPSE_WEB_CHAT_ENABLED==="true" && process.env.SYNAPSE_WEB_LINE_PROVIDER_VERIFIED==="true" && id&&secret&&process.env.OPENROUTER_API_KEY?{id,secret}:null;
}
export async function ready(ctx:NonNullable<Awaited<ReturnType<typeof publishedTestCatalog>>>){
 if(!lineConfig())return false;
 const checks=await Promise.all([
  ctx.db.from("web_chat_customers").select("id").eq("owner_id",ctx.owner).limit(1),
  ctx.db.from("web_chat_sessions").select("token_hash").eq("owner_id",ctx.owner).limit(1),
  ctx.db.from("web_chat_messages").select("id,sender_display_name").eq("owner_id",ctx.owner).limit(1),
 ]);
 return checks.every(c=>!c.error);
}
export async function webContext(){
 if(!lineConfig())return null;
 const ctx=await publishedTestCatalog();
 return ctx&&await ready(ctx)?ctx:null;
}
export type WebContext=NonNullable<Awaited<ReturnType<typeof webContext>>>;
export async function customer(ctx:WebContext){
 const token=(await cookies()).get(SESSION)?.value;
 if(!token||!/^[\w-]{43}$/.test(token))return null;
 const session=await ctx.db.from("web_chat_sessions").select("customer_id").eq("token_hash",sha(token)).eq("owner_id",ctx.owner).gt("expires_at",new Date().toISOString()).maybeSingle();
 if(session.error||!session.data)return null;
 const result=await ctx.db.from("web_chat_customers").select("id,display_name,waiting").eq("owner_id",ctx.owner).eq("id",session.data.customer_id).maybeSingle();
 return result.error?null:result.data;
}
export const catalogReturn=(login?:"cancelled"|"failed")=>webChatOrigin+testCatalogPath+"?chat=1"+(login?"&login="+login:"");
