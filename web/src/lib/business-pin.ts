export type BusinessPin = { latitude: string; longitude: string };
export type BusinessPlace = { placeId: string };
export type BusinessLocation = BusinessPin | BusinessPlace;

export const businessPinError = "กรุณาระบุละติจูด -90 ถึง 90 และลองจิจูด -180 ถึง 180 ให้ครบทั้งสองค่า";
export const businessPlaceError = "ข้อมูลสถานที่ไม่ถูกต้อง กรุณาเลือกสถานที่ใหม่หรือระบุพิกัดเอง";

export function parseBusinessPin(latitude: string, longitude: string): BusinessPin | null {
  const lat = latitude.trim(), lng = longitude.trim();
  if (!lat || !lng || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lat) || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(lng)) return null;
  const a = Number(lat), b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return null;
  return { latitude: String(a), longitude: String(b) };
}

export function parseBusinessPlace(placeId: string): BusinessPlace | null {
  const id = placeId.trim();
  return id.length > 0 && id.length <= 2048 && /^[A-Za-z0-9_-]+$/.test(id) ? { placeId: id } : null;
}

export function parseBusinessLocation(values: Record<string, string>): BusinessLocation | null {
  return parseBusinessPlace(values.location_place_id ?? "") ?? parseBusinessPin(values.location_latitude ?? "", values.location_longitude ?? "");
}

/** Places data is transient display data; persist only the exempt Place ID. */
export function businessLocationFields(location: BusinessLocation | null) {
  if (location && "placeId" in location) return { location_place_id: location.placeId, location_latitude: "", location_longitude: "" };
  return { location_place_id: "", location_latitude: location?.latitude ?? "", location_longitude: location?.longitude ?? "" };
}

export function businessPinHref(pin: BusinessLocation, ownerName = "ตำแหน่งธุรกิจ"): string {
  const query = "placeId" in pin
    ? new URLSearchParams({ api: "1", query: ownerName || "ตำแหน่งธุรกิจ", query_place_id: pin.placeId })
    : new URLSearchParams({ api: "1", query: pin.latitude + "," + pin.longitude });
  return "https://www.google.com/maps/search/?" + query.toString();
}
