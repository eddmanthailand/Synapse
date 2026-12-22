// Stable IDs match the Super Admin template catalog; future Owner forms remain separate.
export const sandboxTemplateIds = ["make-to-order","projects","classes","services","accommodation","rentals"] as const;
export type SandboxTemplateId = typeof sandboxTemplateIds[number];
export const manufacturingTemplateId: SandboxTemplateId = "make-to-order";

export function readSandboxTemplate(url: string): SandboxTemplateId | null {
  const id = new URL(url).searchParams.get("template");
  return id === null ? manufacturingTemplateId : (sandboxTemplateIds as readonly string[]).includes(id) ? id as SandboxTemplateId : null;
}

export function sandboxApiUrl(template: SandboxTemplateId = manufacturingTemplateId) {
  return "/api/admin/business-sandbox?template=" + encodeURIComponent(template);
}
