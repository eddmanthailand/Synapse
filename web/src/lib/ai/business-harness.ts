import type {SandboxTemplateId} from "@/lib/business-template-sandbox";
import {customerKnowledgePolicy} from "./knowledge-policy";
import {wantsWholeWebCatalog,webCatalogOverview} from "@/lib/web-chat/catalog-overview";
import {wantsWebEstimate,webEstimate} from "@/lib/web-chat/estimate";
import {conversationFocus,focusedPublicRecord,compactWebContext,mentionedProducts} from "@/lib/web-chat/conversation";
import {focusedSpecReply,webHandoffPolicy} from "@/lib/web-chat/handoff";

/** Template registry: never substitute rules from an unrelated business.
 * Web Chat uses this adapter; shared credit/authorization/delivery stays outside. */
const madeToOrder={
 template:"make-to-order" as const,modelPolicy:customerKnowledgePolicy,webHandoffPolicy,
 quoteAuthority:{preliminary:"verified_calculator",final:"owner_review",autoFixedPrice:false} as const,
 ownerGuide:"ตรวจสินค้า/ไซซ์/วัสดุ/สีจริง; คิดจำนวนขั้นต่ำและขั้นราคาตามคู่ไซซ์-วัสดุ; ค่าตกแต่งต้องมีกฎ; ขนส่ง/ภาษีที่ไม่ยืนยันแยกออก; ใบเสนอราคาจริงให้ Owner ตรวจ. LINE ยังใช้กฎการส่งต่อราคาเดิม.",
 wantsWholeCatalog:wantsWholeWebCatalog,catalogOverview:webCatalogOverview,
 wantsEstimate:wantsWebEstimate,estimate:webEstimate,
 focus:conversationFocus,focusedRecord:focusedPublicRecord,compactContext:compactWebContext,mentionedProducts,specReply:focusedSpecReply,
};
export function resolveBusinessHarness(template:SandboxTemplateId){
 return template===madeToOrder.template?madeToOrder:null;
}
