export const contactFields = [
  { key: "contact_phone", label: "เบอร์โทรศัพท์", placeholder: "เช่น 02 123 4567", type: "tel" },
  { key: "contact_email", label: "อีเมล", placeholder: "เช่น info@example.com", type: "email" },
  { key: "contact_line", label: "LINE Official Account", placeholder: "เช่น @myshop หรือ https://lin.ee/…", type: "text" },
  { key: "contact_facebook", label: "Facebook", placeholder: "https://www.facebook.com/…", type: "text" },
  { key: "contact_website", label: "เว็บไซต์", placeholder: "https://example.com", type: "text" },
] as const;

export type ContactKey = typeof contactFields[number]["key"];

export function contactLink(key: ContactKey, rawValue: string): string | null {
  const value = rawValue.trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value)) return null;
  if (key === "contact_phone") {
    const phone = value.replace(/[\s()-]/g, "");
    return /^\+?\d{7,15}$/.test(phone) ? "tel:" + phone : null;
  }
  if (key === "contact_email") return /^[^\s@?&#=]+@[^\s@?&#=]+\.[^\s@?&#=]+$/.test(value) ? "mailto:" + value.split("@").map(encodeURIComponent).join("@") : null;
  if (key === "contact_line" && /^@[a-zA-Z0-9._-]+$/.test(value)) return "https://line.me/R/ti/p/" + encodeURIComponent(value);
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || !url.hostname.includes(".")) return null;
    const host = url.hostname.toLowerCase();
    const onDomain = (domain: string) => host === domain || host.endsWith("." + domain);
    if (key === "contact_line" && !["line.me", "lin.ee"].some(onDomain)) return null;
    if (key === "contact_facebook" && !["facebook.com", "fb.com", "fb.me", "m.me"].some(onDomain)) return null;
    return url.href;
  } catch { return null; }
}
