import {createClient} from "@supabase/supabase-js";
export function testServer(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SYNAPSE_LINE_TEST_SUPABASE_SECRET_KEY;
 return url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null;
}
