import {ownerVoiceProfile,voiceModels,validVoiceModelSetting} from "@/lib/owner-voice-pilot";
import { IMAGE_PROFILES,isImageProfile,isModelSlug,parseImageModels,parseImageEndpoints } from "@/lib/ai/image-model-catalog";
import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models?supported_parameters=tools";
const profileKeys = new Set(["owner_ai_admin", "super_admin_ai_admin",...IMAGE_PROFILES,ownerVoiceProfile]);

type Model = {
  id: string;
  name: string;
  contextLength: number | null;
  promptPrice: string | null;
  completionPrice: string | null;
};

type SavedSetting = {
  profile: string;
  model_id: string | null;
  backup_model_id: string | null;
  markup_multiplier: number | null;
  updated_at: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? value as Record<string, unknown>
    : null;
}

function asModel(value: unknown): Model | null {
  const item = asRecord(value);
  if (!item || typeof item.id !== "string") return null;

  const architecture = asRecord(item.architecture);
  const inputModalities = architecture?.input_modalities;
  const supportedParameters = item.supported_parameters;

  if (
    !Array.isArray(inputModalities) ||
    !inputModalities.includes("image") ||
    !Array.isArray(supportedParameters) ||
    !supportedParameters.includes("tools")
  ) {
    return null;
  }

  const pricing = asRecord(item.pricing);
  const contextLength = typeof item.context_length === "number"
    ? item.context_length
    : null;

  return {
    id: item.id,
    name: typeof item.name === "string" ? item.name : item.id,
    contextLength,
    promptPrice: typeof pricing?.prompt === "string" ? pricing.prompt : null,
    completionPrice: typeof pricing?.completion === "string" ? pricing.completion : null,
  };
}

async function getAdminContext() {
  const allowedEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  if (!allowedEmail || !hasSupabaseConfig()) {
    return { response: Response.json({ error: "การตั้งค่าผู้ดูแลระบบยังไม่ครบ" }, { status: 503 }) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  const email = data.user?.email?.trim().toLowerCase();

  if (error || !data.user || email !== allowedEmail) {
    return { response: Response.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 }) };
  }

  return { supabase, userId: data.user.id };
}

async function getModels(): Promise<Model[] | null> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(OPENROUTER_MODELS_URL, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const payload = asRecord(await response.json());
    if (!Array.isArray(payload?.data)) return null;

    return payload.data
      .map(asModel)
      .filter((model): model is Model => model !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function imageCatalogRequest(path:string){
 const key=process.env.OPENROUTER_API_KEY?.trim();if(!key)return null;
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
 try{const response=await fetch("https://openrouter.ai/api/v1/images/models"+path,{headers:{Authorization:`Bearer ${key}`},cache:"no-store",signal:controller.signal});return response.ok?await response.json():null;}
 catch{return null;}finally{clearTimeout(timeout);}
}
async function getImageModels(){return parseImageModels(await imageCatalogRequest(""));}
export async function GET(request:Request) {
  const admin = await getAdminContext();
  if ("response" in admin) return admin.response;

  const imageId=new URL(request.url).searchParams.get("imageModelId");
  if(imageId!==null){
    if(!isModelSlug(imageId))return Response.json({error:"โมเดลไม่ถูกต้อง"},{status:400});
    const endpoints=parseImageEndpoints(await imageCatalogRequest("/"+imageId.split("/").map(encodeURIComponent).join("/")+"/endpoints"),imageId);
    return endpoints===null?Response.json({error:"โหลดราคาโมเดลภาพไม่สำเร็จ"},{status:503}):Response.json({endpoints},{headers:{"Cache-Control":"private, no-store"}});
  }
  const [{ data, error }, models,imageModels] = await Promise.all([
    admin.supabase
      .from("platform_ai_model_settings")
      .select("profile, model_id, backup_model_id, markup_multiplier, updated_at"),
    getModels(),getImageModels(),
  ]);

  if (error) {
    return Response.json({ error: "โหลดการตั้งค่าโมเดลไม่สำเร็จ" }, { status: 500 });
  }

  return Response.json({
    models: models ?? [],
    settings: (data ?? []) as SavedSetting[],
    catalogAvailable: models !== null,
    imageModels:imageModels??[],imageCatalogAvailable:imageModels!==null,voiceModels,voiceCatalogAvailable:true,voiceSessionEnabled:false,
  });
}

export async function PUT(request: Request) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"คำขอไม่ถูกต้อง"},{status:403});
  const admin = await getAdminContext();
  if ("response" in admin) return admin.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const payload = asRecord(body);
  const profile = payload?.profile;
  const modelId = typeof payload?.modelId === "string" && payload.modelId.trim()
    ? payload.modelId.trim()
    : null;
  const backupModelId = typeof payload?.backupModelId === "string" && payload.backupModelId.trim()
    ? payload.backupModelId.trim()
    : null;
  const markupInput = payload?.markupMultiplier;
  const checkVersion=payload!==null&&Object.hasOwn(payload,"expectedUpdatedAt");
  const expected=payload?.expectedUpdatedAt;
  if(checkVersion&&(expected!==null&&(typeof expected!=="string"||!Number.isFinite(Date.parse(expected)))))return Response.json({error:"ข้อมูลการยืนยันไม่ถูกต้อง"},{status:400});

  if (
    typeof profile !== "string" ||
    !profileKeys.has(profile) ||
    ((profile === "super_admin_ai_admin" || profile === "super_admin_image_generation") && modelId === null) ||
    (backupModelId !== null && modelId === null) ||
    ((profile === "owner_ai_admin" || profile === "owner_image_generation") && modelId === null &&
      (typeof markupInput !== "number" || !Number.isFinite(markupInput)))
  ) {
    return Response.json({ error: "ตั้งค่าโมเดลหลักหรือ Markup ให้ครบ" }, { status: 400 });
  }

  if(profile===ownerVoiceProfile&&!validVoiceModelSetting(modelId,backupModelId,markupInput))return Response.json({error:"เลือก GPT Realtime 2.1 Mini และ Markup Voice 1–1000 โดยไม่กำหนดโมเดลสำรอง"},{status:400});
  let markupMultiplier: number | null = null;
  if (profile === "owner_ai_admin" || profile === "owner_image_generation" || profile===ownerVoiceProfile) {
    if (markupInput === null || markupInput === "") {
      markupMultiplier = null;
    } else if (
      typeof markupInput === "number" &&
      Number.isFinite(markupInput) &&
      markupInput >= 1 &&
      markupInput <= 1000
    ) {
      markupMultiplier = markupInput;
    } else {
      return Response.json({ error: "Markup ต้องเป็นตัวคูณตั้งแต่ 1 ถึง 1000" }, { status: 400 });
    }
  }

  if (profile!==ownerVoiceProfile&&(modelId !== null || backupModelId !== null)) {
    const models = isImageProfile(profile)?await getImageModels():await getModels();
    if (!models) {
      return Response.json({ error: "โหลดรายการโมเดลจาก OpenRouter ไม่สำเร็จ" }, { status: 503 });
    }
    if (modelId !== null && !models.some((model) => model.id === modelId)) {
      return Response.json({ error: "โมเดลหลักไม่อยู่ในรายการที่รองรับแล้ว" }, { status: 400 });
    }
    if (backupModelId !== null && !models.some((model) => model.id === backupModelId)) {
      return Response.json({ error: "โมเดลสำรองไม่อยู่ในรายการที่รองรับแล้ว" }, { status: 400 });
    }
    if (backupModelId === modelId) {
      return Response.json({ error: "โมเดลสำรองต้องไม่ซ้ำกับโมเดลหลัก" }, { status: 400 });
    }
  }

  const values={profile,model_id:modelId,backup_model_id:backupModelId,markup_multiplier:markupMultiplier,updated_by:admin.userId,updated_at:new Date().toISOString()};
  const table=admin.supabase.from("platform_ai_model_settings");
  const mutation=checkVersion?(expected===null?table.insert(values):table.update(values).eq("profile",profile).eq("updated_at",expected as string)):table.upsert(values,{onConflict:"profile"});
  const {data,error}=await mutation.select("profile, model_id, backup_model_id, markup_multiplier, updated_at").maybeSingle();
  if(checkVersion&&!error&&!data||checkVersion&&error?.code==="23505")return Response.json({error:"การตั้งค่าเปลี่ยนแล้ว กรุณาตรวจค่าเดิมและสั่งใหม่"},{status:409});
  if(error||!data)return Response.json({error:"บันทึกการตั้งค่าไม่สำเร็จ"},{status:500});

  return Response.json({ setting: data as SavedSetting });
}
