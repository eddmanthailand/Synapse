import {getTestOwner} from "@/lib/line/test-owner";
import {resolveTestDestination} from "@/lib/line/test-account";
import {fetchLineQuota} from "@/lib/line/quota";
export const dynamic="force-dynamic";
export async function GET(){
 const ctx=await getTestOwner();if(!ctx)return Response.json({error:"ไม่มีสิทธิ์"},{status:403});
 const destination=await resolveTestDestination(),token=process.env.SYNAPSE_LINE_TEST_ACCESS_TOKEN;
 const quota=destination&&token?await fetchLineQuota(destination,token):null;
 return Response.json({quota},{headers:{"Cache-Control":"private, no-store"}});
}
