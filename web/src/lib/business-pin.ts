export type BusinessPin = { latitude: string; longitude: string };

export const businessPinError = "กรุณาระบุละติจูด -90 ถึง 90 และลองจิจูด -180 ถึง 180 ให้ครบทั้งสองค่า";

export function parseBusinessPin(latitude: string, longitude: string): BusinessPin | null {
  const lat = latitude.trim(), lng = longitude.trim();
  if (!lat || !lng || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lat) || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lng)) return null;
  const a = Number(lat), b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return null;
  return { latitude: String(a), longitude: String(b) };
}

export function businessPinHref(pin: BusinessPin): string {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(pin.latitude + "," + pin.longitude);
}
