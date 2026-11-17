import { HIJRI_MONTHS, WEEKDAYS, fromHijri, hijriMonthLength, toHijri, type HDate } from './calc/hijri';

/**
 * Monthly Gregorian ↔ Hijri calendar pages (/hijri-calendar/YYYY-MM/).
 * Every date comes from the Umm al-Qura calendar (ICU `islamic-umalqura`), the same as /hijri/.
 * Occasions are only those that follow from a Hijri date (Ramadan, the two Eids, Arafah, the Hijri new year)
 * or a fixed Gregorian date already covered on the site (UAE National Day, 2 December). Moon sighting may move
 * the Hijri ones by a day, and every page says so.
 * Range: January 2026 to December 2027. Extend FIRST/LAST before the end of 2027.
 */
/** When these pages' text last changed (sitemap lastmod). */
export const HIJRI_CALENDAR_UPDATED = '2026-11-17';

export const G_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const FIRST = { y: 2026, m: 1 };
const LAST = { y: 2027, m: 12 };

export type CalMonth = { y: number; m: number; key: string }; // m = 1..12, key = 'YYYY-MM'
export type CalDay = { iso: string; day: number; weekday: string; h: HDate };
export type HijriSpan = { year: number; month: number; name: string; length: number; startIso: string; startsHere: boolean };
export type Occasion = { iso: string; name: string; hijri: boolean; href?: string };

const key = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function calendarMonths(): CalMonth[] {
  const out: CalMonth[] = [];
  for (let y = FIRST.y, m = FIRST.m; y < LAST.y || (y === LAST.y && m <= LAST.m); m === 12 ? (y++, (m = 1)) : m++) out.push({ y, m, key: key(y, m) });
  return out;
}

export const gName = (c: { y: number; m: number }) => `${G_MONTHS[c.m - 1]} ${c.y}`;
export const hName = (h: HDate) => `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year} هـ`;

export function monthDays(c: { y: number; m: number }): CalDay[] {
  const len = new Date(Date.UTC(c.y, c.m, 0)).getUTCDate();
  return Array.from({ length: len }, (_, i) => {
    const d = new Date(Date.UTC(c.y, c.m - 1, i + 1));
    return { iso: iso(d), day: i + 1, weekday: WEEKDAYS[d.getUTCDay()], h: toHijri(d) };
  });
}

/** The Hijri months that overlap this Gregorian month, in order. */
export function hijriSpans(days: CalDay[]): HijriSpan[] {
  const out: HijriSpan[] = [];
  for (const d of days) {
    if (out.some((s) => s.year === d.h.year && s.month === d.h.month)) continue;
    const start = fromHijri({ year: d.h.year, month: d.h.month, day: 1 })!;
    out.push({ year: d.h.year, month: d.h.month, name: HIJRI_MONTHS[d.h.month - 1], length: hijriMonthLength(d.h.year, d.h.month), startIso: iso(start), startsHere: d.h.day === 1 });
  }
  return out;
}

const HIJRI_OCCASIONS: { month: number; day: number; name: (y: number) => string; guide?: [number, string] }[] = [
  { month: 1, day: 1, name: (y) => `رأس السنة الهجرية ${y}`, guide: [1449, '/guides/new-year-2027/'] },
  { month: 9, day: 1, name: (y) => `أول أيام رمضان ${y}`, guide: [1448, '/guides/ramadan-1448/'] },
  { month: 10, day: 1, name: (y) => `عيد الفطر ${y}`, guide: [1448, '/guides/ramadan-1448/'] },
  { month: 12, day: 9, name: (y) => `يوم عرفة ${y}`, guide: [1448, '/guides/ramadan-1448/'] },
  { month: 12, day: 10, name: (y) => `عيد الأضحى ${y}`, guide: [1448, '/guides/ramadan-1448/'] },
];

export function occasions(days: CalDay[]): Occasion[] {
  const out: Occasion[] = [];
  for (const d of days) {
    for (const o of HIJRI_OCCASIONS) {
      if (d.h.month === o.month && d.h.day === o.day) out.push({ iso: d.iso, name: o.name(d.h.year), hijri: true, href: o.guide && o.guide[0] === d.h.year ? o.guide[1] : undefined });
    }
    const [y, m, day] = d.iso.split('-').map(Number);
    if (m === 12 && day === 2) out.push({ iso: d.iso, name: `اليوم الوطني الإماراتي (عيد الاتحاد) ${y - 1971}`, hijri: false, href: y === 2026 ? '/guides/uae-national-day-2026/' : undefined });
    if (m === 1 && day === 1) out.push({ iso: d.iso, name: `رأس السنة الميلادية ${y}`, hijri: false });
  }
  return out;
}

export function neighbours(c: CalMonth): { prev: CalMonth | null; next: CalMonth | null } {
  const all = calendarMonths();
  const i = all.findIndex((x) => x.key === c.key);
  return { prev: all[i - 1] ?? null, next: all[i + 1] ?? null };
}
