const safeInteger=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function parseUsage(payload:unknown) {
  if(!payload||typeof payload!=="object")return null;
  const p=payload as {id?:unknown;model?:unknown;provider?:unknown;usage?:{cost?:unknown;prompt_tokens?:unknown;completion_tokens?:unknown;prompt_tokens_details?:{cached_tokens?:unknown}}};
  const u=p.usage,cached=u?.prompt_tokens_details?.cached_tokens??0;
  if(typeof p.id!=="string"||!p.id||typeof p.provider!=="string"||!p.provider||typeof p.model!=="string"||!u||typeof u.cost!=="number"||!Number.isFinite(u.cost)||u.cost<0||!safeInteger(u.prompt_tokens)||!safeInteger(u.completion_tokens)||!safeInteger(cached)||cached>u.prompt_tokens)return null;
  return {generation:p.id,model:p.model,provider:p.provider,cost:u.cost,input:u.prompt_tokens,output:u.completion_tokens,cached};
}
