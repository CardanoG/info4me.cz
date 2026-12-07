// Czech date/time helpers. Calendar dates (YYYY-MM-DD) are handled arithmetically,
// instants are converted to Europe/Prague via Intl (timezone data only, no locale data needed).

const WEEKDAYS = ['Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota'];
const MONTHS_GEN = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const MONTHS_NOM = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];

export const TIMEZONE = 'Europe/Prague';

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

/** "Po", "Út", ... */
export function weekdayShort(str) {
  const p = parseDate(str);
  return ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'][p.weekday];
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
