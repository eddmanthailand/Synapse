import {redirect} from "next/navigation";
import type {Metadata,Viewport} from "next";
import {getTestOwner} from "@/lib/line/test-owner";
import OwnerAssistantInstall from "@/components/owner-assistant-install";
export const dynamic="force-dynamic";
export const metadata:Metadata={title:"ติดตั้งแอปพลิเคชัน",manifest:"/assistant/manifest.webmanifest",appleWebApp:{capable:true,title:"AI ผู้ช่วย",statusBarStyle:"default"},icons:{apple:"/assistant/icon-192.png"}};
export const viewport:Viewport={themeColor:"#0d6b56",width:"device-width",initialScale:1,viewportFit:"cover"};
export default async function Page(){if(!await getTestOwner())redirect("/admin/login?next=assistant-install");return <OwnerAssistantInstall/>;}
