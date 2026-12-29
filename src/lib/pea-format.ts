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
const percent = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const quantity = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

/** 7,27 € */
export const fmtPrice = (v: number) => euros.format(v);
/** 1 235 € */
export const fmtAmount = (v: number) => wholeEuros.format(v);
/** +1 235 € */
export const fmtSignedAmount = (v: number) => signedWholeEuros.format(v);
/** 0.123 → +12,3 % */
export const fmtSignedRate = (v: number) => signedPercent.format(v);
/** 12.34 → 12,3 % */
export const fmtWeight = (v: number) => `${percent.format(v)}\u00a0%`;
/** 1 part, 12 parts */
export const fmtShares = (v: number) => `${quantity.format(v)} part${Math.abs(v) >= 2 ? "s" : ""}`;
export const fmtQuantity = (v: number) => quantity.format(v);
/** 29 décembre 2026, 1er janvier 2027 */
export const fmtDay = (date: string) => day.format(new Date(date)).replace(/^1 /, "1er ");

const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });

/** mercredi 30 décembre, vendredi 1er janvier */
export const fmtWeekday = (date: string) => weekday.format(new Date(date)).replace(/ 1 /, " 1er ");

/** Nom court : l'export donne le nom légal complet (« … UCITS ETF EUR (ACC) »). */
export const shortName = (name: string) => name.replace(/\s+UCITS ETF.*$/i, "");

export const gainColor = (v: number) =>
  v >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400";
