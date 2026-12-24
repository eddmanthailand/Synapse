import {NextRequest,NextResponse} from "next/server";
import {lineConfig,webContext,catalogReturn,LOGIN,SESSION,callbackUrl,sessionSeconds,cookieOptions,sha,random} from "@/lib/web-chat/session";
import {validStatusJobId,customerJobStatusPath} from "@/lib/customer-job-status"; import {webChatOrigin} from "@/lib/web-chat/session"; import {verifiedLineIdentity} from "@/lib/web-chat/validation";
export async function GET(request:NextRequest){
 const response=NextResponse.redirect(catalogReturn(request.nextUrl.searchParams.get("error")==="access_denied"?"cancelled":"failed"));
 response.cookies.set(LOGIN,"",{...cookieOptions,maxAge:0});
 try{
 const config=lineConfig(),ctx=await webContext();
 if(!config||!ctx)return response;
 const code=request.nextUrl.searchParams.get("code"),state=request.nextUrl.searchParams.get("state");
 const login=JSON.parse(request.cookies.get(LOGIN)?.value??"null");
 if(!login||!code||!state||login.state!==state||typeof login.nonce!=="string"||typeof login.verifier!=="string")return response;
 const token=await fetch("https://api.line.me/oauth2/v2.1/token",{method:"POST",body:new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:callbackUrl,client_id:config.id,client_secret:config.secret,code_verifier:login.verifier}),signal:AbortSignal.timeout(8000)});
 if(!token.ok)return response;
 const {id_token}=await token.json();
 if(typeof id_token!=="string")return response;
 const verified=await fetch("https://api.line.me/oauth2/v2.1/verify",{method:"POST",body:new URLSearchParams({id_token,client_id:config.id,nonce:login.nonce}),signal:AbortSignal.timeout(8000)});
 if(!verified.ok)return response;
 const user=verifiedLineIdentity(await verified.json(),config.id,login.nonce);
 if(!user)return response;
 const saved=await ctx.db.from("web_chat_customers").upsert({owner_id:ctx.owner,line_user_id:user.lineUserId,display_name:user.displayName},{onConflict:"owner_id,line_user_id"}).select("id").single();
 if(saved.error)return response;
 // The CRM association is optional while drafts are applied separately. Its transaction
 // reads the verified identity from our service-only table; never match accounts by name.
 // Missing RPC/schema, ambiguous names or conflicting offline links must not prevent chat login.
 try{await ctx.db.rpc("crm_associate_verified_web",{p_owner:ctx.owner,p_web:saved.data.id});}catch{/* CRM linking can be retried at next verified login */}
 // Rotate old session only after successful verification, and never keep LINE tokens.
 const session=random();
 const created=await ctx.db.from("web_chat_sessions").insert({token_hash:sha(session),owner_id:ctx.owner,customer_id:saved.data.id,expires_at:new Date(Date.now()+sessionSeconds*1000).toISOString()});
 if(created.error)return response;
 const old=request.cookies.get(SESSION)?.value;if(old)await ctx.db.from("web_chat_sessions").delete().eq("owner_id",ctx.owner).eq("token_hash",sha(old));
 response.headers.set("Location",validStatusJobId(login.job)?webChatOrigin+customerJobStatusPath(login.job):catalogReturn());
 response.cookies.set(SESSION,session,{...cookieOptions,maxAge:sessionSeconds});
 }catch{/* keep login failure private */}
 return response;
}
