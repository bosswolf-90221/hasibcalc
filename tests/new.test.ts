import { describe, expect, test } from 'vitest';
import { hijriAgeFromGregorian, hijriAgeFromHijri } from '../src/lib/calc/hijri-age';
import { calcPayday } from '../src/lib/calc/payday';
import { pregnancyMonth } from '../src/lib/calc/pregnancy';

const val = <T>(r: { ok: boolean } & ({ ok: true; value: T } | { ok: false })) => { if (!r.ok) throw new Error('expected ok'); return r.value; };

describe('hijri age', () => {
  test('born 1 Jan 1995 (29 Rajab 1415), on 25 Oct 2026 (14 Jumada I 1448)', () => {
    const a = val(hijriAgeFromGregorian({ birthDate: '1995-01-01', onDate: '2026-10-25' }));
    expect(a.birthHijri).toEqual({ year: 1415, month: 7, day: 29 });
    expect([a.years, a.months, a.days]).toEqual([32, 9, 15]);
    expect(a.gregorianYears).toBe(31);
    expect(a.nextBirthdayHijriYear).toBe(1448);
    expect(a.isBirthday).toBe(false);
  });
  test('Hijri input gives the same answer', () => {
    const a = val(hijriAgeFromHijri({ hDay: 29, hMonth: 7, hYear: 1415, onDate: '2026-10-25' }));
    expect(a.birthGregorian).toBe('1995-01-01');
    expect([a.years, a.months, a.days]).toEqual([32, 9, 15]);
  });
  test('on the Hijri birthday the age turns over and next birthday is today', () => {
    const b = val(hijriAgeFromHijri({ hDay: 14, hMonth: 5, hYear: 1418, onDate: '2026-10-25' }));
    expect([b.years, b.months, b.days]).toEqual([30, 0, 0]);
    expect(b.isBirthday).toBe(true);
    expect(b.daysToNextBirthday).toBe(0);
  });
  test('Hijri age runs ahead of Gregorian age by about 3%', () => {
    const a = val(hijriAgeFromGregorian({ birthDate: '1960-03-15', onDate: '2026-10-25' }));
    const g = a.gregorianYears + a.gregorianMonths / 12;
    const h = a.years + a.months / 12;
    expect(h / g).toBeGreaterThan(1.025);
    expect(h / g).toBeLessThan(1.035);
  });
  test('validation', () => {
    expect(hijriAgeFromGregorian({ birthDate: '2030-01-01', onDate: '2026-10-25' }).ok).toBe(false);
    expect(hijriAgeFromGregorian({ birthDate: '1900-01-01', onDate: '2026-10-25' }).ok).toBe(false);
    expect(hijriAgeFromHijri({ hDay: 1, hMonth: 13, hYear: 1415, onDate: '2026-10-25' }).ok).toBe(false);
    expect(hijriAgeFromHijri({ hDay: 1, hMonth: 1, hYear: 1460, onDate: '2026-10-25' }).ok).toBe(false);
  });
});

describe('salary day', () => {
  test('27th, Fri–Sat weekend, moved earlier', () => {
    const p = val(calcPayday({ payDay: 27, weekend: 'fri-sat', rule: 'before', onDate: '2026-10-25' }));
    expect(p.next.actual).toBe('2026-10-27');
    expect(p.daysLeft).toBe(2);
    expect(p.upcoming).toHaveLength(12);
    expect(p.upcoming[1]).toMatchObject({ nominal: '2026-11-27', actual: '2026-11-26', weekday: 'الخميس', shifted: true });
  });
  test('moved later instead', () => {
    const p = val(calcPayday({ payDay: 27, weekend: 'fri-sat', rule: 'after', onDate: '2026-11-01' }));
    expect(p.next.actual).toBe('2026-11-29');
  });
  test('day 31 becomes the last day of short months', () => {
    const p = val(calcPayday({ payDay: 31, weekend: 'sat-sun', rule: 'none', onDate: '2026-11-05' }));
    expect(p.next.actual).toBe('2026-11-30');
    expect(p.upcoming[3].actual).toBe('2027-02-28');
  });
  test('a salary pushed into the next month is still found', () => {
    // 31 Jan 2027 is a Sunday; with a Sat–Sun weekend and "after" it is paid on Monday 1 Feb.
    const p = val(calcPayday({ payDay: 31, weekend: 'sat-sun', rule: 'after', onDate: '2027-02-01' }));
    expect(p.next.actual).toBe('2027-02-01');
    expect(p.isToday).toBe(true);
  });
  test('validation', () => {
    expect(calcPayday({ payDay: 0, weekend: 'fri-sat', rule: 'none', onDate: '2026-10-25' }).ok).toBe(false);
    expect(calcPayday({ payDay: 32, weekend: 'fri-sat', rule: 'none', onDate: '2026-10-25' }).ok).toBe(false);
  });
});

describe('pregnancy month', () => {
  test('weeks to months', () => {
    expect(pregnancyMonth(1)).toBe(1);
    expect(pregnancyMonth(4)).toBe(1);
    expect(pregnancyMonth(5)).toBe(2);
    expect(pregnancyMonth(13)).toBe(3);
    expect(pregnancyMonth(14)).toBe(4);
    expect(pregnancyMonth(22)).toBe(5);
    expect(pregnancyMonth(27)).toBe(6);
    expect(pregnancyMonth(28)).toBe(7);
    expect(pregnancyMonth(36)).toBe(9);
    expect(pregnancyMonth(42)).toBe(9);
  });
});

import { calcOvulation } from '../src/lib/calc/ovulation';
describe('ovulation', () => {
  test('28-day cycle: ovulation day 14, fertile 9–14, next period day 29', () => {
    const o = val(calcOvulation({ lmpDate: '2026-10-01', cycleDays: 28, periodDays: 5, onDate: '2026-10-05' }));
    expect(o.cycleDay).toBe(5);
    expect(o.focus).toMatchObject({ start: '2026-10-01', periodEnd: '2026-10-05', fertileStart: '2026-10-09', ovulation: '2026-10-14', nextStart: '2026-10-29' });
    expect(o.daysToOvulation).toBe(9);
    expect(o.periodToday).toBe(true);
    expect(o.fertileToday).toBe(false);
  });
  test('after ovulation the focus moves to the next cycle', () => {
    const o = val(calcOvulation({ lmpDate: '2026-10-01', cycleDays: 28, periodDays: 5, onDate: '2026-10-20' }));
    expect(o.focus.start).toBe('2026-10-29');
    expect(o.focus.ovulation).toBe('2026-11-11');
    expect(o.daysToNextPeriod).toBe(9);
  });
  test('35-day cycle ovulates around day 21; fertile today', () => {
    const o = val(calcOvulation({ lmpDate: '2026-10-01', cycleDays: 35, periodDays: 5, onDate: '2026-10-18' }));
    expect(o.focus.ovulation).toBe('2026-10-21');
    expect(o.fertileToday).toBe(true);
  });
  test('an old last period rolls forward whole cycles', () => {
    const o = val(calcOvulation({ lmpDate: '2026-08-01', cycleDays: 30, periodDays: 5, onDate: '2026-10-25' }));
    expect(o.current.start).toBe('2026-09-30');
    expect(o.cycleDay).toBe(26);
    expect(o.upcoming).toHaveLength(3);
  });
  test('validation', () => {
    expect(calcOvulation({ lmpDate: '2026-11-01', cycleDays: 28, periodDays: 5, onDate: '2026-10-25' }).ok).toBe(false);
    expect(calcOvulation({ lmpDate: '2026-10-01', cycleDays: 15, periodDays: 5, onDate: '2026-10-25' }).ok).toBe(false);
    expect(calcOvulation({ lmpDate: '2026-10-01', cycleDays: 28, periodDays: 12, onDate: '2026-10-25' }).ok).toBe(false);
  });
});

import { calcLeave } from '../src/lib/calc/annual-leave';
describe('annual leave', () => {
  const base = { salary: 6000, startDate: '2024-03-01', annualDays: 30, takenDays: 40, divisor: '30' as const };
  test('2 years 8 months: 80 days, 40 left, 8,000 AED', () => {
    const l = val(calcLeave({ ...base, endDate: '2026-10-31' }));
    expect([l.fullYears, l.months, l.extraDays]).toEqual([2, 32, 0]);
    expect(l.entitled).toBe(80);
    expect(l.remaining).toBe(40);
    expect(l.amount).toBe(8000);
    expect(l.years).toHaveLength(3);
    expect(l.years[2]).toMatchObject({ earned: 20, partial: true });
  });
  test('365 divisor', () => {
    const l = val(calcLeave({ ...base, endDate: '2026-10-31', divisor: '365' }));
    expect(l.amount).toBeCloseTo(40 * 6000 * 12 / 365, 1);
  });
  test('first year: 2 days per complete month; none before 6 months', () => {
    expect(val(calcLeave({ ...base, takenDays: 0, startDate: '2026-01-01', endDate: '2026-09-30' })).entitled).toBe(18);
    const s = val(calcLeave({ ...base, takenDays: 0, startDate: '2026-06-01', endDate: '2026-10-25' }));
    expect(s.eligible).toBe(false);
    expect(s.amount).toBe(0);
  });
  test('exactly one year gives 30 days; a longer contract gives more', () => {
    expect(val(calcLeave({ ...base, takenDays: 0, startDate: '2025-01-01', endDate: '2025-12-31' })).entitled).toBe(30);
    expect(val(calcLeave({ ...base, takenDays: 0, annualDays: 45, startDate: '2025-01-01', endDate: '2025-12-31' })).entitled).toBe(45);
  });
  test('taking more than the balance leaves nothing', () => {
    const l = val(calcLeave({ ...base, takenDays: 100, endDate: '2026-10-31' }));
    expect(l.remaining).toBe(0);
    expect(l.overdrawn).toBe(20);
  });
  test('validation', () => {
    expect(calcLeave({ ...base, annualDays: 20, endDate: '2026-10-31' }).ok).toBe(false);
    expect(calcLeave({ ...base, endDate: '2023-01-01' }).ok).toBe(false);
  });
});

import { calcGpa } from '../src/lib/calc/gpa';
describe('gpa', () => {
  const C = (...xs: [string, number | null][]) => xs.map(([grade, hours]) => ({ grade, hours }));
  test('Saudi 5-point semester GPA', () => {
    const g = val(calcGpa({ system: 's5', prevGpa: null, prevHours: null, courses: C(['A', 3], ['B+', 4], ['C', 2]) }));
    expect(g.semPoints).toBe(38.25);
    expect(g.semGpa).toBeCloseTo(4.25, 5);
    expect(g.hasPrev).toBe(false);
  });
  test('cumulative with previous hours', () => {
    const g = val(calcGpa({ system: 's5', prevGpa: 4.2, prevHours: 60, courses: C(['A+', 3], ['A', 3], ['B+', 4], ['B', 2], ['C+', 3]) }));
    expect(g.semGpa).toBeCloseTo(65.75 / 15, 6);
    expect(g.cumGpa).toBeCloseTo((252 + 65.75) / 75, 6);
    expect(g.totalHours).toBe(75);
  });
  test('F weighs 1 out of 5 and 0 out of 4', () => {
    expect(val(calcGpa({ system: 's5', prevGpa: null, prevHours: null, courses: C(['F', 3]) })).semGpa).toBe(1);
    expect(val(calcGpa({ system: 's4', prevGpa: null, prevHours: null, courses: C(['F', 3]) })).semGpa).toBe(0);
  });
  test('4.0 scale with minus grades', () => {
    const g = val(calcGpa({ system: 'us4', prevGpa: null, prevHours: null, courses: C(['A-', 3], ['B-', 3]) }));
    expect(g.semGpa).toBeCloseTo(3.2, 6);
  });
  test('empty rows are skipped; half-filled rows and wrong-scale grades are errors', () => {
    expect(val(calcGpa({ system: 's5', prevGpa: null, prevHours: null, courses: C(['A', 3], ['', null]) })).courses).toHaveLength(1);
    expect(calcGpa({ system: 's5', prevGpa: null, prevHours: null, courses: C(['A', null]) }).ok).toBe(false);
    expect(calcGpa({ system: 's5', prevGpa: null, prevHours: null, courses: C(['A-', 3]) }).ok).toBe(false);
    expect(calcGpa({ system: 's4', prevGpa: 4.5, prevHours: 30, courses: C(['A', 3]) }).ok).toBe(false);
    expect(calcGpa({ system: 's5', prevGpa: null, prevHours: null, courses: C(['', null]) }).ok).toBe(false);
  });
});

import { calcGpaTarget } from '../src/lib/calc/gpa-target';
describe('gpa target', () => {
  test('reachable: 3.5 after 60h, want 3.75 with 15h → 4.75', () => {
    const t = val(calcGpaTarget({ system: 's5', current: 3.5, doneHours: 60, target: 3.75, nextHours: 15, leftHours: null }));
    expect(t.needed).toBeCloseTo(4.75, 6);
    expect(t.status).toBe('reachable');
  });
  test('impossible in one semester, and the pharmacy example', () => {
    const t = val(calcGpaTarget({ system: 's4', current: 3.37, doneHours: 108, target: 3.7, nextHours: 18, leftHours: 72 }));
    expect(t.status).toBe('impossible');
    expect(t.hoursAtMax).toBeCloseTo(118.8, 6);
    expect(t.bestAtGraduation).toBeCloseTo((363.96 + 288) / 180, 6);
  });
  test('already safe when even the minimum keeps you above target', () => {
    expect(val(calcGpaTarget({ system: 's5', current: 4.8, doneHours: 120, target: 4.3, nextHours: 15, leftHours: null })).status).toBe('already');
  });
  test('validation', () => {
    expect(calcGpaTarget({ system: 's4', current: 4.5, doneHours: 60, target: 3, nextHours: 15, leftHours: null }).ok).toBe(false);
    expect(calcGpaTarget({ system: 's5', current: 3, doneHours: 60, target: 4, nextHours: 15, leftHours: 10 }).ok).toBe(false);
  });
});

import { googleCalUrl, icsFile } from '../src/lib/calendar';
import { gratuityWhatIf } from '../src/lib/views';
import { loanWhatIf } from '../src/lib/views-extra';
import { calcGratuity } from '../src/lib/calc/gratuity';
describe('add to calendar', () => {
  test('builds an all-day Google link and an .ics with a reminder', () => {
    expect(googleCalUrl('اليوم الوطني', '2026-12-02', 'x')).toContain('dates=20261202%2F20261203');
    const ics = icsFile('يوم الراتب', ['2026-11-26', '2026-12-25'], 'a, b');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261226'.replace('1226', '1225'));
    expect(ics).toContain('DTEND;VALUE=DATE:20261126'.replace('1126', '1127'));
    expect(ics).toContain('DESCRIPTION:a\\, b');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});
describe('what-if lines', () => {
  test('end of service: one more year at 21 days, cap reached', () => {
    const g = calcGratuity({ basicSalary: 6000, startDate: '2022-01-01', endDate: '2024-12-31' });
    if (!g.ok) throw new Error();
    const w = gratuityWhatIf(g.value);
    expect(w[0]).toContain('4,200'); // 21 × 200
    const long = calcGratuity({ basicSalary: 6000, startDate: '1990-01-01', endDate: '2024-12-31' });
    if (!long.ok) throw new Error();
    expect(gratuityWhatIf(long.value)[0]).toContain('الحد الأعلى');
  });
  test('loan: shorter term means less interest', () => {
    const w = loanWhatIf({ principal: 100000, annualRatePercent: 4.5, months: 48, method: 'reducing' });
    expect(w).toHaveLength(3);
    expect(w[0]).toContain('أقل');
    expect(w[1]).toContain('أكثر');
  });
});

import { hijriTodayLine, hijriMonthTable } from '../src/lib/exhibits-extra';
describe('hijri today line and month table', () => {
  test('30 Oct 2026 is Friday 19 Jumada al-Ula 1448', () => {
    const line = hijriTodayLine('2026-10-30');
    expect(line).toContain('الجمعة 19 جمادى الأولى 1448 هـ');
    expect(line).toContain('30 أكتوبر 2026');
  });
  test('month table lists every day and marks today', () => {
    const t = hijriMonthTable('2026-10-30');
    const rows = t.match(/<tr[ >]/g)!.length - 1;
    expect([29, 30]).toContain(rows);
    expect(t).toContain('aria-current="date"><td class="num">19</td>');
    expect(t).toContain('<td class="num">10</td><td>الأربعاء</td><td>21 أكتوبر 2026</td>');
  });
});

import { gregMonthHijriTable } from '../src/lib/exhibits-extra';
describe('Gregorian month with Hijri dates', () => {
  test('October and November 2026 match Umm al-Qura', () => {
    const oct = gregMonthHijriTable('2026-10-31', 0);
    expect(oct).toContain('aria-current="date"><td>31 أكتوبر</td><td>السبت</td><td>20 جمادى الأولى 1448 هـ</td>');
    const nov = gregMonthHijriTable('2026-10-31', 1);
    expect(nov).toContain('<td>9 نوفمبر</td><td>الاثنين</td><td>29 جمادى الأولى 1448 هـ</td>');
    expect(nov).toContain('<td>11 نوفمبر</td><td>الأربعاء</td><td>1 جمادى الآخرة 1448 هـ</td>');
    expect(nov.match(/<tr>/g)!.length).toBe(31); // header + 30 days
  });
});

import { gpaSemestersTable } from '../src/lib/exhibits-extra';
import { gpaAfterSemesters } from '../src/lib/calc/gpa-target';
describe('gpa semesters table', () => {
  test('values from 3.0 and 2.0 over 1-4 full-mark semesters of 15 hours after 60 hours', () => {
    const f = (c: number, n: number) => gpaAfterSemesters(c, 60, 15, n, 5).toFixed(2);
    expect([1, 2, 3, 4].map((n) => f(3.0, n))).toEqual(['3.40', '3.67', '3.86', '4.00']);
    expect([1, 2, 3, 4].map((n) => f(2.0, n))).toEqual(['2.60', '3.00', '3.29', '3.50']);
    const html = gpaSemestersTable();
    expect(html).toContain('3.86');
    expect(html.match(/<tr>/g)?.length).toBe(6);
  });
});

import { ramadanDaysTable, ramadanYearsTable, hijriYearsTable } from '../src/lib/exhibits-extra';
describe('ramadan tables', () => {
  test('Ramadan 1448 day by day (Umm al-Qura)', () => {
    const t = ramadanDaysTable(1448);
    expect(t.match(/<tr/g)?.length).toBe(30); // header + 29 days
    expect(t).toContain('<td class="num">1</td><td>الاثنين<br>');
    expect(t).toContain('<td class="num">27</td><td>السبت</td><td class="nw">6 مارس 2027</td>');
    expect(t).toContain('بداية العشر الأواخر');
  });
  test('Ramadan start dates 1446-1450', () => {
    const t = ramadanYearsTable(1446, 1450);
    for (const d of ['1 مارس 2025', '18 فبراير 2026', '8 فبراير 2027', '28 يناير 2028', '16 يناير 2029']) expect(t).toContain(d);
  });
});

describe('hijri years table', () => {
  test('first and last day of Hijri years (Umm al-Qura)', () => {
    const t = hijriYearsTable(1348, 1349);
    expect(t).toContain('<td class="num">1348</td><td class="nw">9 يونيو 1929</td><td class="nw">28 مايو 1930</td>');
    const t2 = hijriYearsTable(1448, 1448);
    expect(t2).toContain('16 يونيو 2026');
    expect(t2).toContain('5 يونيو 2027');
    expect(hijriYearsTable(1343, 1450).match(/<tr>/g)!.length).toBe(109);
  });
});

import { calcDues } from '../src/lib/calc/exit-dues';
describe('exit dues', () => {
  test('7 years at 8,000 with 150 leave days taken: gratuity + 60 days of leave', () => {
    const d = val(calcDues({ basicSalary: 8000, startDate: '2019-03-01', endDate: '2026-02-28', unpaidAbsenceDays: 0, takenDays: 150 }));
    expect(d.leave.remaining).toBe(60);
    expect(d.leave.amount).toBe(16000);
    expect(d.total).toBeCloseTo(d.gratuity.total + 16000, 2);
    expect(Math.round(d.total * 100) / 100).toBe(60043.84);
  });
  test('under a year: no gratuity, leave only', () => {
    const d = val(calcDues({ basicSalary: 5000, startDate: '2026-01-01', endDate: '2026-09-30', unpaidAbsenceDays: 0, takenDays: 0 }));
    expect(d.gratuity.total).toBe(0);
    expect(d.leave.amount).toBe(3000);
    expect(d.gratuityShare).toBe(0);
  });
  test('validation errors name the page fields', () => {
    const r = calcDues({ basicSalary: null, startDate: '2026-01-01', endDate: '2026-09-30', unpaidAbsenceDays: 0, takenDays: 0 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0].field).toBe('basicSalary');
  });
});

describe('hijriNowLine: the answer to «أي شهر هجري الآن؟»', () => {
  test('names the current Umm al-Qura month and its order', async () => {
    const { hijriNowLine } = await import('../src/lib/exhibits-extra');
    // 11 November 2026 is 1 Jumada al-Akhirah 1448, the same day the page shows in its calendar check.
    const line = hijriNowLine('2026-11-11');
    expect(line).toContain('جمادى الآخرة 1448 هـ');
    expect(line).toContain('الشهر السادس');
    expect(line).toContain('واليوم 1 جمادى الآخرة');
  });
  test('gives the twelfth month its full ordinal', async () => {
    const { hijriNowLine } = await import('../src/lib/exhibits-extra');
    const { fromHijri } = await import('../src/lib/calc/hijri');
    const d = fromHijri({ year: 1448, month: 12, day: 10 });
    const iso = d!.toISOString().slice(0, 10);
    expect(hijriNowLine(iso)).toContain('الشهر الثاني عشر');
  });
});

describe('weeks to months (calcWeeks)', () => {
  test('70 weeks = 490 days ≈ 16.1 months; from 1 Jan 2027 ends 5 May 2028 = 16 months and 4 days', async () => {
    const { calcWeeks } = await import('../src/lib/calc/weeks');
    const r = val(calcWeeks({ amount: 70, unit: 'weeks', startDate: '2027-01-01' }));
    expect(r.days).toBe(490);
    expect(r.months).toBeCloseTo(16.0989, 3);
    expect(r.endDate).toBe('2028-05-05');
    expect([r.calMonths, r.calRemainderDays]).toEqual([16, 4]);
    expect(r.pregnancyMonth).toBeNull();
  });
  test('40 weeks is month 9 of pregnancy; 43 weeks ≈ 9.9 months', async () => {
    const { calcWeeks } = await import('../src/lib/calc/weeks');
    expect(val(calcWeeks({ amount: 40, unit: 'weeks', startDate: '2027-01-01' })).pregnancyMonth).toBe(9);
    expect(val(calcWeeks({ amount: 43, unit: 'weeks', startDate: '2027-01-01' })).months).toBeCloseTo(9.889, 3);
  });
  test('6 months ≈ 26.09 weeks; calendar end 31 Aug + 6 months clamps to 28 Feb', async () => {
    const { calcWeeks } = await import('../src/lib/calc/weeks');
    const r = val(calcWeeks({ amount: 6, unit: 'months', startDate: '2026-08-31' }));
    expect(r.weeks).toBeCloseTo(26.0887, 3);
    expect(r.endDate).toBe('2027-02-28');
    expect([r.calMonths, r.calRemainderDays]).toEqual([6, 0]);
  });
  test('rejects empty and negative input', async () => {
    const { calcWeeks } = await import('../src/lib/calc/weeks');
    expect(calcWeeks({ amount: null, unit: 'weeks', startDate: '2027-01-01' }).ok).toBe(false);
    expect(calcWeeks({ amount: -3, unit: 'weeks', startDate: '2027-01-01' }).ok).toBe(false);
    expect(calcWeeks({ amount: 3, unit: 'months', startDate: 'x' }).ok).toBe(false);
  });
});

import { calendarMonths, monthDays, hijriSpans, occasions } from '../src/lib/hijri-calendar';
import { fromHijri } from '../src/lib/calc/hijri';
describe('hijri calendar pages (lib/hijri-calendar)', () => {
  test('covers January 2026 to December 2027', () => {
    const m = calendarMonths();
    expect(m.length).toBe(24);
    expect(m[0].key).toBe('2026-01');
    expect(m[23].key).toBe('2027-12');
  });
  test('matches Umm al-Qura: 25 November 2026 = 15 Jumada al-Akhirah 1448', () => {
    const d = monthDays({ y: 2026, m: 11 });
    expect(d.length).toBe(30);
    expect(d[24].h).toEqual({ year: 1448, month: 6, day: 15 });
    expect(d[24].weekday).toBe('الأربعاء');
  });
  test('lists the Hijri months in a Gregorian month with their start dates', () => {
    const s = hijriSpans(monthDays({ y: 2026, m: 11 }));
    expect(s.map((x) => x.month)).toEqual([5, 6]);
    expect(s[1].startsHere).toBe(true);
    expect(s[1].startIso).toBe('2026-11-11');
  });
  test('finds UAE National Day and the Ramadan 1448 start', () => {
    const dec = occasions(monthDays({ y: 2026, m: 12 }));
    expect(dec.some((o) => o.iso === '2026-12-02' && o.name.includes('55'))).toBe(true);
    const all = calendarMonths().flatMap((c) => occasions(monthDays(c)));
    const ram = all.find((o) => o.name === 'أول أيام رمضان 1448')!;
    expect(ram.iso).toBe(fromHijri({ year: 1448, month: 9, day: 1 })!.toISOString().slice(0, 10));
  });
});
