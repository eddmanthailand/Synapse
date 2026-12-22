import {createHash} from "node:crypto";
import {catalogServer} from "@/lib/catalog/public-test";
import {runCatalogFollowup} from "@/lib/line/catalog-followup";
import {resolveTestDestination} from "@/lib/line/test-account";
export const dynamic="force-dynamic";
export async function POST(request:Request){
 const token=request.headers.get("x-synapse-test-run")??"";
 if(!/^[0-9a-f]{64}$/.test(token))return new Response("Forbidden",{status:403});
 const db=catalogServer(),owner=process.env.SYNAPSE_LINE_TEST_OWNER_ID,destination=await resolveTestDestination();
 if(!db||!owner||!destination)return new Response("Unavailable",{status:503});
 const hash=createHash("sha256").update(token).digest("hex"),now=new Date().toISOString();
 const {data,error}=await db.from("line_test_ai_run").update({claimed_at:now}).eq("token_hash",hash).eq("owner_id",owner).eq("destination",destination).is("claimed_at",null).gt("expires_at",now).select("line_message_id").maybeSingle();
 if(error||!data)return new Response("Forbidden",{status:403});
 return Response.json({status:await runCatalogFollowup(owner,destination,data.line_message_id)},{headers:{"Cache-Control":"no-store"}});
}
