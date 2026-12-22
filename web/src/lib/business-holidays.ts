// Nationwide reference dates only; never automatic business closures.
// 2569: https://www.banhwa.go.th/index/add_file/25691118_DFS9zGu.pdf
// Special 16 Dec: https://www.thaigov.go.th/uploads/document/74/2026/11/pdf/20261111072003_3043.pdf#page=11
// 2570: annual rules https://www.soc.go.th/?page_id=3799 and
// https://datacenter.dmh.go.th/DTC/HolidayShow.aspx (provisional; no unannounced dates).
const references: Record<string, string> = {
  "2026-01-01":"วันขึ้นปีใหม่","2026-01-02":"วันหยุดกรณีพิเศษ","2026-03-03":"มาฆบูชา",
  "2026-04-06":"วันจักรี","2026-04-13":"สงกรานต์","2026-04-14":"สงกรานต์","2026-04-15":"สงกรานต์",
  "2026-05-04":"ฉัตรมงคล","2026-05-11":"พืชมงคล","2026-05-31":"วิสาขบูชา","2026-06-01":"ชดเชยวิสาขบูชา",
  "2026-06-03":"วันเฉลิมพระชนมพรรษาพระราชินี","2026-07-28":"วันเฉลิมพระชนมพรรษาพระเจ้าอยู่หัว","2026-07-29":"อาสาฬหบูชา","2026-07-30":"เข้าพรรษา",
  "2026-08-12":"วันแม่แห่งชาติ","2026-10-13":"นวมินทรมหาราช","2026-10-23":"ปิยมหาราช",
  "2026-12-05":"วันชาติ / วันพ่อแห่งชาติ","2026-12-07":"ชดเชยวันพ่อแห่งชาติ","2026-12-10":"รัฐธรรมนูญ","2026-12-16":"วันหยุดราชการกรณีพิเศษ","2026-12-31":"วันสิ้นปี",
  "2027-01-01":"วันขึ้นปีใหม่","2027-02-21":"มาฆบูชา","2027-02-22":"ชดเชยมาฆบูชา",
  "2027-04-06":"วันจักรี","2027-04-13":"สงกรานต์","2027-04-14":"สงกรานต์","2027-04-15":"สงกรานต์",
  "2027-05-04":"ฉัตรมงคล","2027-05-20":"วิสาขบูชา","2027-06-03":"วันเฉลิมพระชนมพรรษาพระราชินี",
  "2027-07-18":"อาสาฬหบูชา","2027-07-19":"เข้าพรรษา","2027-07-28":"วันเฉลิมพระชนมพรรษาพระเจ้าอยู่หัว",
  "2027-08-12":"วันแม่แห่งชาติ","2027-10-13":"นวมินทรมหาราช","2027-10-23":"ปิยมหาราช","2027-10-25":"ชดเชยปิยมหาราช",
  "2027-12-05":"วันชาติ / วันพ่อแห่งชาติ","2027-12-06":"ชดเชยวันพ่อแห่งชาติ","2027-12-10":"รัฐธรรมนูญ","2027-12-31":"วันสิ้นปี",
};
export const holidaySources: Record<number, {text:string;url:string}> = {
  2026: { text: "รายการราชการทั่วประเทศ 2569 และมติ ครม. 16 ธ.ค.", url: "https://www.banhwa.go.th/index/add_file/25691118_DFS9zGu.pdf" },
  2027: { text: "ข้อมูลอ้างอิง 2570 เบื้องต้น อาจเปลี่ยนแปลง รอประกาศเพิ่มเติม", url: "https://datacenter.dmh.go.th/DTC/HolidayShow.aspx" },
};
export function referenceHoliday(date: string) { return references[date]; }
export function currentBusinessYear() { return Number(new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: "Asia/Bangkok" }).format(new Date())); }

export type AnnualHolidays = Record<string, string[]>;
export function parseAnnualHolidays(raw: string): AnnualHolidays | null {
  if (!raw.trim()) return {};
  try {
    const input: unknown = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    const result: AnnualHolidays = {};
    const entries = Object.entries(input);
    if (entries.length > 100) return null;
    for (const [year, dates] of entries) {
      if (!/^\d{4}$/.test(year) || +year < 1900 || +year > 2199 || !Array.isArray(dates) || dates.length > 366) return null;
      const unique = new Set<string>();
      for (const date of dates) {
        if (typeof date !== "string" || !date.startsWith(year+"-") || !/^\d{4}-\d{2}-\d{2}$/.test(date) || unique.has(date)) return null;
        const d = new Date(date + "T00:00:00Z");
        if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== date) return null;
        unique.add(date);
      }
      result[year] = [...unique].sort();
    }
    return result;
  } catch { return null; }
}

// Shared interpretation for future authorized Owner-assistant context.
export function annualHolidayStatus(annual: AnnualHolidays, year = currentBusinessYear()) {
  const dates = annual[String(year)];
  return { year, configured: Array.isArray(dates), dates: dates ?? [] };
}
