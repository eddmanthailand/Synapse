export const weekdays = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์", "อาทิตย์"] as const;
export const hourModes = ["unset", "open", "closed", "appointment", "all_day"] as const;
export type HourMode = typeof hourModes[number];
export type TimeRange = { start: string; end: string };
export type DayHours = { mode: HourMode; ranges: TimeRange[] };
export type BusinessHours = { timezone: "Asia/Bangkok"; days: DayHours[]; exceptions: { date: string; hours: DayHours }[] };
export const hoursError = "กรุณาตรวจสอบเวลาเปิด-ปิด ช่วงเวลาที่ซ้ำกัน และวันที่ปรับเวลาทำการ";

export function emptyBusinessHours(): BusinessHours {
  return { timezone: "Asia/Bangkok", days: weekdays.map(() => ({ mode: "unset", ranges: [] })), exceptions: [] };
}
export function dayForMode(mode: HourMode): DayHours {
  return { mode, ranges: mode === "open" ? [{ start: "09:00", end: "18:00" }] : [] };
}

function minutes(value: unknown) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

function validDay(value: unknown): value is DayHours {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const d = value as DayHours;
  if (!hourModes.includes(d.mode) || !Array.isArray(d.ranges)) return false;
  if (d.mode !== "open") return d.ranges.length === 0;
  if (!d.ranges.length || d.ranges.length > 2) return false;
  const ranges = d.ranges.map(range => {
    if (!range || typeof range !== "object") return null;
    const a = minutes(range.start); let b = minutes(range.end);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) return null;
    if (b < a) b += 1440;
    return [a, b];
  });
  if (ranges.some(range => range === null)) return false;
  const sorted = (ranges as number[][]).sort((a, b) => a[0] - b[0]);
  return sorted.every((range, i) => i === 0 || range[0] >= sorted[i - 1][1]);
}

export function parseBusinessHours(raw: string): BusinessHours | null {
  if (!raw.trim()) return emptyBusinessHours();
  try {
    const value = JSON.parse(raw) as BusinessHours;
    if (!value || value.timezone !== "Asia/Bangkok" || !Array.isArray(value.days) || value.days.length !== 7 || !value.days.every(validDay) || !Array.isArray(value.exceptions) || value.exceptions.length > 30) return null;
    const dates = new Set<string>();
    for (const exception of value.exceptions) {
      if (!exception || typeof exception.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(exception.date) || dates.has(exception.date) || !validDay(exception.hours) || exception.hours.mode === "unset") return null;
      const date = new Date(exception.date + "T00:00:00Z");
      if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== exception.date) return null;
      dates.add(exception.date);
    }
    return value;
  } catch { return null; }
}

export function describeDayHours(day:DayHours|null|undefined){if(!day)return "ใช้เวลาทำการปกติ";if(day.mode==="open")return Array.isArray(day.ranges)?day.ranges.map(r=>r.start+"–"+r.end+(r.end<r.start?" (วันถัดไป)":"")).join(" · "):"ช่วงเวลาไม่ถูกต้อง";return ({unset:"ยังไม่ระบุ",closed:"ปิด",appointment:"ตามนัด",all_day:"เปิด 24 ชม."} as Record<string,string>)[day.mode]??"ไม่ถูกต้อง";}
