/** Séances de la Bourse de Paris (Euronext) : 9 h – 17 h 30, du lundi au vendredi. */

const OPEN = 9 * 60;
const CLOSE = 17 * 60 + 30;
/** 24 et 31 décembre : clôture en début d'après-midi */
const HALF_DAY_CLOSE = 14 * 60;
const DAY_MS = 86_400_000;

export interface TradingSession {
  /** Séance en cours */
  open: boolean;
  /** Jour de la séance en cours, sinon de la prochaine : AAAA-MM-JJ */
  day: string;
  /** Séance écourtée */
  half: boolean;
}

/** Dimanche de Pâques, calcul grégorien usuel. */
function easterSunday(year: number): number {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
}

function isTradingDay(utcDay: number): boolean {
  const date = new Date(utcDay);
  if (date.getUTCDay() === 0 || date.getUTCDay() === 6) return false;
  const easter = easterSunday(date.getUTCFullYear());
  // Vendredi saint et lundi de Pâques
  if (utcDay === easter - 2 * DAY_MS || utcDay === easter + DAY_MS) return false;
  return !["01-01", "05-01", "12-25", "12-26"].includes(date.toISOString().slice(5, 10));
}

/** Jour à Paris : AAAA-MM-JJ */
export function parisDay(date: Date): string {
  return date.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
}

export function getTradingSession(now: Date): TradingSession {
  // « 2026-12-29 21:30 », heure de Paris
  const [today, time] = now
    .toLocaleString("sv-SE", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })
    .split(" ");
  const [hours, minutes] = time.split(":").map(Number);
  const minute = hours * 60 + minutes;
  const isHalf = (utcDay: number) =>
    ["12-24", "12-31"].includes(new Date(utcDay).toISOString().slice(5, 10));

  let day = Date.parse(today);
  const over = minute > (isHalf(day) ? HALF_DAY_CLOSE : CLOSE);
  const open = isTradingDay(day) && minute >= OPEN && !over;
  if (over) day += DAY_MS;
  while (!isTradingDay(day)) day += DAY_MS;
  return { open, day: new Date(day).toISOString().slice(0, 10), half: isHalf(day) };
}

export function isMarketOpen(now = new Date()): boolean {
  return getTradingSession(now).open;
}
