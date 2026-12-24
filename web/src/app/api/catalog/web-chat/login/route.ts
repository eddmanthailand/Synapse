import {NextRequest,NextResponse} from "next/server"; import {validStatusJobId} from "@/lib/customer-job-status";
import {createHash} from "node:crypto";
import {lineConfig,random,cookieOptions,LOGIN,callbackUrl,webContext,catalogReturn} from "@/lib/web-chat/session";
export async function GET(request:NextRequest){const job=request.nextUrl.searchParams.get("job");
 const config=lineConfig();
 if(!config||!await webContext())return NextResponse.redirect(catalogReturn("failed"));
 const state=random(),nonce=random(),verifier=random();
 const url=new URL("https://access.line.me/oauth2/v2.1/authorize");
 url.search=new URLSearchParams({response_type:"code",client_id:config.id,redirect_uri:callbackUrl,state,scope:"openid profile",nonce,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256"}).toString();
 const response=NextResponse.redirect(url);response.cookies.set(LOGIN,JSON.stringify({state,nonce,verifier,...(validStatusJobId(job)?{job}:{})}),{...cookieOptions,maxAge:600});
 return response;
}
