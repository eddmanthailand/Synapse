import {servePublishedImage} from "@/lib/catalog/public-image";
export const dynamic="force-dynamic";
export async function GET(request:Request){return servePublishedImage(request);}
