/**
 * Rejoue sur l'historique les règles « acheter selon l'état du marché ».
 * Produit les chiffres affichés dans src/components/mon-pea/market-timing.tsx et when-to-buy.tsx.
 *
 *   node scripts/backtest-regles-achat.mjs
 *
 * 100 versés à chaque début de mois, 0,5 % de frais par ordre, espèces non rémunérées
 * (cas du PEA). Une règle ne voit que les cours de la veille. Chaque fenêtre commence
 * un mois après la précédente : elles se recouvrent, donc ne sont pas indépendantes.
 */
import YahooFinance from "yahoo-finance2";

const yf = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
const FEE = 0.005;
const MONTHLY = 100;

const MARKETS = [
  { name: "S&P 500, dividendes compris", symbol: "^SP500TR", years: 15 },
  { name: "S&P 500 depuis 1950, hors dividendes", symbol: "^GSPC", years: 15, monthOnly: true },
  { name: "CAC 40, hors dividendes", symbol: "^FCHI", years: 15 },
  { name: "Nikkei 225, hors dividendes", symbol: "^N225", years: 15 },
  { name: "MSCI World (IWDA)", symbol: "IWDA.AS", years: 10 },
];

const allCash = (s) => s.cash;
const RULES = {
  "Attendre une baisse de 5 %": { buy: (s) => (s.fromHigh <= -0.05 ? s.cash : 0) },
  "Attendre une baisse de 10 %": { buy: (s) => (s.fromHigh <= -0.1 ? s.cash : 0) },
  "Attendre une baisse de 20 %": { buy: (s) => (s.fromHigh <= -0.2 ? s.cash : 0) },
  "Garder la moitié pour les baisses de 10 %": {
    buy: (s) => (s.fromHigh <= -0.1 ? s.cash : s.payday ? MONTHLY / 2 : 0),
  },
  "Acheter seulement au-dessus de la moyenne 200 jours": {
    buy: (s) => (s.aboveAverage ? s.cash : 0),
  },
  "Vendre sous la moyenne 200 jours": {
    buy: (s) => (s.aboveAverage ? s.cash : 0),
    sell: (s) => !s.aboveAverage,
  },
};

async function load(symbol) {
  const { quotes } = await yf.chart(symbol, { period1: "1928-01-01", interval: "1d" });
  const days = quotes.filter((q) => q.close);
  const prices = days.map((q) => q.adjclose ?? q.close);
  // Plus bas et ouverture ramenés à l'échelle des cours ajustés des dividendes
  const lows = days.map((q, i) => prices[i] * Math.min(1, (q.low || q.close) / q.close));
  const opens = days.map((q, i) => prices[i] * ((q.open || q.close) / q.close));
  const month = (q) => q.date.toISOString().slice(0, 7);
  const paydays = days.flatMap((q, i) => (i > 0 && month(q) !== month(days[i - 1]) ? [i] : []));
  const state = prices.map((p, i) => {
    const average = prices.slice(Math.max(0, i - 199), i + 1);
    return {
      fromHigh: p / Math.max(...prices.slice(Math.max(0, i - 251), i + 1)) - 1,
      aboveAverage: i < 199 || p > average.reduce((a, b) => a + b, 0) / average.length,
    };
  });
  return { prices, lows, opens, paydays, state };
}

function finalValue({ prices, paydays, state }, from, to, rule) {
  let cash = 0;
  let shares = 0;
  let next = from;
  for (let i = paydays[from]; i <= paydays[to]; i++) {
    const payday = next < to && i === paydays[next];
    if (payday) {
      cash += MONTHLY;
      next++;
    }
    const s = { ...state[i - 1], cash, payday };
    if (shares > 0 && rule.sell?.(s)) {
      cash += shares * prices[i] * (1 - FEE);
      shares = 0;
      continue;
    }
    const amount = Math.min(cash, rule.buy(s));
    shares += (amount * (1 - FEE)) / prices[i];
    cash -= amount;
  }
  return cash + shares * prices[paydays[to]];
}

const pct = (v, digits = 1) => `${(v * 100).toFixed(digits)} %`.padStart(8);
const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Prix payé en attendant pendant le mois, au lieu d'acheter à la clôture du 1er jour.
 * a et b : première et dernière séance du mois.
 */
const WAITS = {
  "4 achats, un par semaine": ({ prices }, a, b) =>
    4 / [0, 5, 10, 15].reduce((s, k) => s + 1 / prices[Math.min(a + k, b)], 0),
  "Ordre 2 % sous le cours, sinon fin de mois": ({ prices, lows, opens }, a, b) => {
    const limit = prices[a - 1] * 0.98;
    for (let i = a; i <= b; i++) if (lows[i] <= limit) return Math.min(limit, opens[i]);
    return prices[b];
  },
  "Attendre la fin du mois": ({ prices }, a, b) => prices[b],
};

/** Écart moyen de parts achetées face à l'achat du 1er jour, selon le mode du marché la veille. */
function waitWithinMonth(market) {
  const { prices, paydays, state } = market;
  const months = paydays
    .map((a, k) => ({ a, b: paydays[k + 1] - 1, later: paydays[k + 12] }))
    .filter(({ a, b }) => a >= 252 && b - a >= 10);
  return [true, false].map((above) => {
    const selected = months.filter(({ a }) => state[a - 1].aboveAverage === above);
    const lines = Object.entries(WAITS).map(([label, pay]) => {
      const gaps = selected.map(({ a, b }) => prices[a] / pay(market, a, b) - 1);
      const m = mean(gaps);
      const spread = Math.sqrt(mean(gaps.map((g) => (g - m) ** 2)) / (gaps.length - 1));
      return `    ${label.padEnd(52)}${pct(m, 2)}   marge ± ${pct(1.96 * spread, 2)}`;
    });
    const year = selected.flatMap(({ a, later }) => (later ? [prices[later] / prices[a] - 1] : []));
    const up = year.filter((r) => r > 0).length / year.length;
    return `  Marché ${above ? "haussier" : "baissier"}, ${selected.length} mois. 12 mois suivants : ${pct(mean(year))} en moyenne, positifs ${pct(up, 0)}\n${lines.join("\n")}`;
  });
}

await Promise.all(
  MARKETS.map(async ({ name, symbol, years, monthOnly }) => {
    const market = await load(symbol);
    const waits = waitWithinMonth(market).join("\n");
    if (monthOnly) return console.log(`\n${name}\n${waits}`);
    const months = years * 12;
    const first = market.paydays.findIndex((i) => i >= 252);
    const starts = market.paydays.map((_, k) => k).slice(first, -months);
    const immediate = starts.map((k) => finalValue(market, k, k + months, { buy: allCash }));

    const lines = Object.entries(RULES).map(([label, rule]) => {
      const gaps = starts
        .map((k, n) => finalValue(market, k, k + months, rule) / immediate[n] - 1)
        .sort((a, b) => a - b);
      const wins = gaps.filter((g) => g > 0).length / gaps.length;
      return `  ${label.padEnd(54)}${pct(gaps[Math.floor(gaps.length / 2)])}   gagne ${pct(wins)}`;
    });
    console.log(`\n${name} : ${starts.length} périodes de ${years} ans\n${lines.join("\n")}\n${waits}`);
  }),
);
