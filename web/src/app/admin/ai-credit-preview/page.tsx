import { redirect } from "next/navigation";
import OwnerPreviewWorkspace from "@/components/owner-preview-workspace";
import { getTestOwner } from "@/lib/line/test-owner";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!await getTestOwner()) redirect("/admin/login");
  return <OwnerPreviewWorkspace screen="credits" />;
}
