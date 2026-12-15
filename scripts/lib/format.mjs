// Czech date/time helpers. Calendar dates (YYYY-MM-DD) are handled arithmetically,
// instants are converted to Europe/Prague via Intl (timezone data only, no locale data needed).

const WEEKDAYS = ['Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota'];
const MONTHS_GEN = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const MONTHS_NOM = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];

const TIMEZONE = 'Europe/Prague';

/** Parses a strict YYYY-MM-DD string. Returns {y, m, d, weekday} or null for anything invalid. */
export function parseDate(str) {
  if (typeof str !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return { y, m, d, weekday: dt.getUTCDay() };
}

/** "Pondělí 7. prosince 2026" */
export function longDate(str) {
  const p = parseDate(str);
  return `${WEEKDAYS[p.weekday]} ${p.d}. ${MONTHS_GEN[p.m - 1]} ${p.y}`;
}

/** "pondělí 7. prosince" (lowercase weekday, no year) */
export function dayMonthLong(str) {
  const p = parseDate(str);
  return `${WEEKDAYS[p.weekday].toLowerCase()} ${p.d}. ${MONTHS_GEN[p.m - 1]}`;
}

/** "7. 12." */
export function shortDate(str) {
  const p = parseDate(str);
  return `${p.d}. ${p.m}.`;
}

/** "Prosinec 2026" */
export function monthLabel(str) {
  const p = parseDate(str);
  return `${MONTHS_NOM[p.m - 1]} ${p.y}`;
}

/** "Pondělí", ... */
export function weekdayLong(str) {
  return WEEKDAYS[parseDate(str).weekday];
}

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Returns {date: 'YYYY-MM-DD', time: 'HH:MM'} of an instant in Europe/Prague. */
export function pragueParts(instant) {
  const parts = {};
  for (const part of partsFormatter.formatToParts(instant)) parts[part.type] = part.value;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function todayPrague(now = new Date()) {
  return pragueParts(now).date;
}

/** Time label of an item relative to the edition day: "05:40" or "6. 12. 23:10". */
export function itemTimeLabel(instant, editionDate) {
  if (!instant) return '';
  const { date, time } = pragueParts(instant);
  return date === editionDate ? time : `${shortDate(date)} ${time}`;
}

/** Calendar date `n` days after (or before, negative n) a YYYY-MM-DD date, as YYYY-MM-DD. */
export function addDays(str, n) {
  const p = parseDate(str);
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

/**
 * ISO 8601 week (Monday to Sunday) of a calendar date. The week belongs to the year of its Thursday,
 * so 2027-01-01 is in 2026-W53 and 2024-12-30 in 2025-W01.
 * @returns {{year: number, week: number, id: string, monday: string, sunday: string}}
 */
export function isoWeek(str) {
  const p = parseDate(str);
  const monday = addDays(str, -((p.weekday + 6) % 7));
  const thursday = parseDate(addDays(monday, 3));
  const dayOfYear = Math.round((Date.UTC(thursday.y, thursday.m - 1, thursday.d) - Date.UTC(thursday.y, 0, 1)) / 86400000);
  const week = Math.floor(dayOfYear / 7) + 1;
  return { year: thursday.y, week, id: `${thursday.y}-W${String(week).padStart(2, '0')}`, monday, sunday: addDays(monday, 6) };
}

/** "14.–20. prosince 2026", "30. listopadu – 6. prosince 2026", "28. prosince 2026 – 3. ledna 2027" */
export function weekRangeLong(monday, sunday) {
  const a = parseDate(monday);
  const b = parseDate(sunday);
  if (a.y !== b.y) return `${a.d}. ${MONTHS_GEN[a.m - 1]} ${a.y} – ${b.d}. ${MONTHS_GEN[b.m - 1]} ${b.y}`;
  if (a.m !== b.m) return `${a.d}. ${MONTHS_GEN[a.m - 1]} – ${b.d}. ${MONTHS_GEN[b.m - 1]} ${b.y}`;
  return `${a.d}.–${b.d}. ${MONTHS_GEN[b.m - 1]} ${b.y}`;
}

/** "14.–20. 12.", "30. 11.–6. 12." (no year; the archive groups weeks by year) */
export function weekRangeShort(monday, sunday) {
  const a = parseDate(monday);
  const b = parseDate(sunday);
  return a.m === b.m ? `${a.d}.–${b.d}. ${b.m}.` : `${a.d}. ${a.m}.–${b.d}. ${b.m}.`;
}
