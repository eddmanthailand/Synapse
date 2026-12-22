import { publishedTestCatalog,allowedPublicImage } from "@/lib/catalog/public-test";
import {catalogImageBucket} from "@/lib/catalog-media";
import {isLogoId,matchesLogoMagic} from "@/lib/business-logo";
import {jpegDimensions} from "@/lib/catalog/jpeg";
import {manufacturingTemplateId,type SandboxTemplateId} from "@/lib/business-template-sandbox";
export async function servePublishedImage(request:Request,template:SandboxTemplateId=manufacturingTemplateId){
 const url=new URL(request.url),id=url.searchParams.get("id"),format=url.searchParams.get("format");
 if(!isLogoId(id)||(format!=="webp"&&format!=="jpeg"))return new Response(null,{status:400});
 const ctx=await publishedTestCatalog(template);
 if(!ctx||!allowedPublicImage(ctx.catalog,id))return new Response(null,{status:404});
 const file=format==="jpeg"?"line.jpg":"display.webp";
 const {data}=await ctx.db.storage.from(catalogImageBucket).download(`${ctx.owner}/${ctx.template}/${id}/${file}`);
 let bytes:Uint8Array<ArrayBuffer>|null=data?new Uint8Array(await data.arrayBuffer()):null;
 if(!bytes&&format==="jpeg"){
  const {data:legacy}=await ctx.db.from("line_test_catalog_thumbnail").select("jpeg_base64").eq("owner_id",ctx.owner).eq("asset_id",id).maybeSingle();
  if(legacy?.jpeg_base64){bytes=new Uint8Array(Buffer.from(legacy.jpeg_base64,"base64"));}
 }
 if(!bytes||bytes.length>1024*1024*5)return new Response(null,{status:404});
 if(format==="jpeg"){const dims=jpegDimensions(bytes);if(!dims||Math.max(dims.width,dims.height)>1024)return new Response(null,{status:404});}
 else if(!matchesLogoMagic(bytes,"image/webp"))return new Response(null,{status:404});
 return new Response(bytes,{headers:{"Content-Type":format==="jpeg"?"image/jpeg":"image/webp","Cache-Control":"public, max-age=60","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"}});
}
