export const testCatalogPath="/catalog/tungdee-studio";
export const testCatalogOrigin="https://synapse.cmidcoteam.workers.dev";
export const testCatalogUrl=testCatalogOrigin+testCatalogPath;
export function publicCatalogImageUrl(id:string,format:"webp"|"jpeg"="webp"){return "/api/catalog/tungdee-studio/image?id="+encodeURIComponent(id)+"&format="+format;}
