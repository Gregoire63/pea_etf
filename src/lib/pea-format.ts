import { knownEtf } from "./pea-etfs.ts";

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const wholeEuros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const signedWholeEuros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});
const signedPercent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const signedDayPercent = new Intl.NumberFormat("fr-FR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const percent = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const quantity = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
/** Un jour seul (2026-12-30) est lu en UTC par défaut : outre-mer, ce serait la veille. */
const localDate = (date: string) => new Date(date.length === 10 ? `${date}T00:00` : date);

const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** 7,27 € */
export const fmtPrice = (v: number) => euros.format(v);
/** 1 235 € */
export const fmtAmount = (v: number) => wholeEuros.format(v);
/** +1 235 € */
export const fmtSignedAmount = (v: number) => signedWholeEuros.format(v);
/** 0.123 → +12,3 % */
export const fmtSignedRate = (v: number) => signedPercent.format(v);
/** Variation d'une séance : 0.0025 → +0,25 % */
export const fmtDayRate = (v: number) => signedDayPercent.format(v);
/** 12.34 → 12,3 % */
export const fmtWeight = (v: number) => `${percent.format(v)}\u00a0%`;
/** 1 part, 12 parts */
export const fmtShares = (v: number) => `${quantity.format(v)} part${Math.abs(v) >= 2 ? "s" : ""}`;
export const fmtQuantity = (v: number) => quantity.format(v);
/** 29 décembre 2026, 1er janvier 2027 */
export const fmtDay = (date: string) => day.format(localDate(date)).replace(/^1 /, "1er ");

const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });

/** mercredi 30 décembre, vendredi 1er janvier */
export const fmtWeekday = (date: string) => weekday.format(localDate(date)).replace(/ 1 /, " 1er ");

/** 15 h 42 */
export const fmtTime = (date: string) => {
  const d = new Date(date);
  return `${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, "0")}`;
};

/** 15:42 → 15 h 42 */
export const fmtClock = (time: string) => time.replace(/^0/, "").replace(":", "\u00a0h\u00a0");

const month = new Intl.DateTimeFormat("fr-FR", { month: "long" });

/** janvier */
export const fmtMonth = (date: Date) => month.format(date);
/** de janvier, d'avril */
export const ofMonth = (date: Date) => {
  const name = fmtMonth(date);
  return /^[ao]/.test(name) ? `d'${name}` : `de ${name}`;
};

/** Nom court : l'export donne le nom légal complet (« … UCITS ETF EUR (ACC) »). */
export const shortName = (name: string) => readableCase(name.replace(/\s+UCITS ETF.*$/i, ""));

const ACRONYMS = new Set(["MSCI", "ESG"]);

/** PEA PROFILE DYNAMIQUE → PEA Profile Dynamique. L'export écrit tout en majuscules. */
function readableCase(name: string): string {
  if (name !== name.toUpperCase()) return name;
  return name.replace(/\p{L}{4,}/gu, (word) =>
    ACRONYMS.has(word) ? word : word[0] + word.slice(1).toLowerCase(),
  );
}

/** Nom d'un titre détenu : celui de l'app s'il est connu, plus court que le nom légal. */
export const titleName = ({ isin, name }: { isin: string; name: string }) =>
  knownEtf(isin)?.name ?? shortName(name);

export const gainColor = (v: number) =>
  v >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400";
