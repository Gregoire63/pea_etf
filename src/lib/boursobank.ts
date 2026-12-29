import type { LiveQuote } from "@/lib/live-quotes";

// Note: malgré le rebranding BoursoBank, les pages bourse/trackers
// sont toujours servies depuis boursorama.com
const BASE = "https://www.boursorama.com";

export interface BoursobankQuote {
  price?: number;
  bid?: number;
  ask?: number;
  spreadPercent?: number;
  change1dPercent?: number;
  volume?: number;
  open?: number;
  high?: number;
  low?: number;
  previousClose?: number;
  /** Dernier échange, heure de Paris : « 2026-12-29 17:35:26 » */
  at?: string;
}

export interface BoursobankHolding {
  name: string;
  isin?: string;
  weight: number;
}

export interface BoursobankData {
  ticker: string;
  url: string;
  quote?: BoursobankQuote;
  holdings?: BoursobankHolding[];
  trackingError?: number;
  /** TER en fraction décimale (ex: 0.0020 pour 0.20 %), extrait de la fiche tracker */
  ter?: number;
  /** ETF de la sélection BoursoMarkets : achat sans frais de courtage. Absent si la fiche est illisible. */
  boursomarkets?: boolean;
  /** ISIN de la fiche : un même symbole peut désigner un autre fonds que celui attendu */
  isin?: string;
  /** Éligible au PEA d'après la fiche. Absent si elle est illisible. */
  peaEligible?: boolean;
  error?: string;
}

export function getBoursoTicker(ticker: string): string {
  const base = ticker.split(".")[0];
  return `1rT${base.toUpperCase()}`;
}

export function getBoursoUrl(ticker: string): string {
  return `${BASE}/bourse/trackers/cours/${getBoursoTicker(ticker)}/`;
}

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "fr-FR,fr;q=0.9,en-US;q=0.8",
  "Cache-Control": "no-cache",
};

function parseNum(s: string): number | undefined {
  const cleaned = s.replace(/\s/g, "").replace(",", ".");
  const n = parseFloat(cleaned);
  return isNaN(n) ? undefined : n;
}

/**
 * Cotation en direct du titre demandé. La page en contient plusieurs (bandeau
 * d'indices et de contrats à terme) : on ne garde que celle du bon symbole.
 */
function extractLiveQuote(html: string, symbol: string): BoursobankQuote | undefined {
  for (const [, raw] of html.matchAll(/data-ist-init="([^"]*)"/g)) {
    try {
      const q = JSON.parse(raw.replace(/&quot;/g, '"'));
      if (q.symbol !== symbol || !(q.last > 0)) continue;
      return {
        price: q.last,
        change1dPercent: typeof q.variation === "number" ? q.variation * 100 : undefined,
        volume: q.totalVolume,
        high: q.high,
        low: q.low,
        previousClose: q.previousClose,
        at: q.tradeDate,
      };
    } catch {
      // Bloc illisible : on essaie le suivant
    }
  }
  return undefined;
}

// Essaie d'extraire un nombre après un pattern regex dans le HTML
function extractNum(html: string, pattern: RegExp): number | undefined {
  const m = html.match(pattern);
  if (!m?.[1]) return undefined;
  return parseNum(m[1]);
}

const extractIsin = (html: string) => html.match(/"fv_code_isin":"([A-Z0-9]{12})_/)?.[1];

/**
 * Symbole Euronext Paris d'une route publique : cw8 et CW8.PA → CW8. null : invalide.
 * Une seule écriture par fiche, sinon chaque variante contournerait les caches.
 */
export function cleanTicker(ticker: string): string | null {
  return ticker.toUpperCase().match(/^([A-Z0-9]{2,6})(\.[A-Z]{1,3})?$/)?.[1] ?? null;
}

/** Une ouverture de l'app lit une douzaine de fiches */
const MAX_READS_PER_CLIENT = 30;
const MAX_READS = 60;
let reads = { minute: 0, total: 0, byClient: new Map<string, number>() };

/**
 * À demander avant de lire une fiche pour une route publique : sans plafond, une boucle
 * d'appels ferait bloquer le serveur par Boursorama, et plus personne n'aurait de cours.
 * Le plafond par visiteur évite qu'un seul prenne la part des autres.
 */
export function mayReadPage(client: string): boolean {
  const minute = Math.floor(Date.now() / 60_000);
  if (reads.minute !== minute) reads = { minute, total: 0, byClient: new Map() };
  const mine = reads.byClient.get(client) ?? 0;
  if (reads.total >= MAX_READS || mine >= MAX_READS_PER_CLIENT) return false;
  reads.total++;
  reads.byClient.set(client, mine + 1);
  return true;
}

/** Adresse du visiteur. Vercel remplace cet en-tête : il ne peut pas être falsifié. */
export const clientOf = (request: Request): string =>
  request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

const LIVE_MS = 45 * 1000;
const liveQuotes = new Map<string, { at: number; quote: Promise<LiveQuote | null> }>();

/** Cours Euronext en temps réel, lu au plus toutes les 45 s par titre. null : fiche illisible ou trop de lectures. */
export function getLiveQuote(ticker: string, client: string): Promise<LiveQuote | null> {
  const known = liveQuotes.get(ticker);
  if (known && Date.now() - known.at < LIVE_MS) return known.quote;
  if (!mayReadPage(client)) return known?.quote ?? Promise.resolve(null);

  const quote = readLiveQuote(ticker).catch((error) => {
    console.warn(`[Boursobank] Cours en direct de ${ticker} :`, error);
    return null;
  });
  if (liveQuotes.size > 500) liveQuotes.clear();
  liveQuotes.set(ticker, { at: Date.now(), quote });
  return quote;
}

async function readLiveQuote(ticker: string): Promise<LiveQuote | null> {
  const res = await fetch(getBoursoUrl(ticker), {
    headers: HEADERS,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const quote = extractLiveQuote(html, getBoursoTicker(ticker));
  if (!quote?.price || !quote.previousClose || !quote.at) return null;
  return {
    isin: extractIsin(html),
    price: quote.price,
    previousClose: quote.previousClose,
    at: quote.at,
  };
}

export async function scrapeBoursobank(ticker: string): Promise<BoursobankData> {
  const url = getBoursoUrl(ticker);
  const result: BoursobankData = { ticker, url };

  try {
    const res = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      result.error = `HTTP ${res.status}`;
      return result;
    }

    const html = await res.text();
    result.boursomarkets = html.includes('title="Produit Boursomarkets"');
    result.isin = extractIsin(html);
    result.peaEligible = html.match(/"fv_eligibilite":\[([^\]]*)\]/)?.[1].includes('"PEA"');
    result.quote = extractLiveQuote(html, getBoursoTicker(ticker));

    // ─── 1. __NEXT_DATA__ (si le site utilise Next.js) ───────────────────────
    const nextMatch = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (nextMatch?.[1]) {
      try {
        const nd = JSON.parse(nextMatch[1]);
        const pageProps =
          nd?.props?.pageProps ??
          nd?.props?.initialProps ??
          nd?.props;

        // Quote
        const q =
          pageProps?.quoteData ??
          pageProps?.quote ??
          pageProps?.security ??
          pageProps?.data?.security;

        if (q) {
          const bid = q.bid ?? q.bidPrice;
          const ask = q.ask ?? q.askPrice;
          result.quote = {
            price: q.lastPrice ?? q.price ?? q.close,
            bid,
            ask,
            change1dPercent: q.changePercent ?? q.variationDay,
            volume: q.volume ?? q.volumeDay,
            open: q.open ?? q.openPrice,
            high: q.high ?? q.highDay,
            low: q.low ?? q.lowDay,
          };
          if (bid && ask) {
            const mid = (bid + ask) / 2;
            result.quote.spreadPercent = mid > 0 ? ((ask - bid) / mid) * 100 : undefined;
          }
        }

        // Composition / holdings
        const comp =
          pageProps?.composition ??
          pageProps?.holdings ??
          pageProps?.data?.composition;

        if (Array.isArray(comp) && comp.length > 0) {
          result.holdings = comp.slice(0, 10).map(
            (h: { name?: string; label?: string; isin?: string; weight?: number; percent?: number }) => ({
              name: h.name ?? h.label ?? "—",
              isin: h.isin,
              weight: h.weight ?? h.percent ?? 0,
            })
          );
        }

        // TER depuis __NEXT_DATA__ si disponible
        if (!result.ter) {
          const rawTer =
            q?.managementFee ?? q?.expenseRatio ?? q?.ter ??
            pageProps?.fundData?.ter ?? pageProps?.fundData?.managementFee;
          if (typeof rawTer === "number" && rawTer > 0) {
            // Boursorama retourne le TER en pourcentage (0.20 = 0.20 %)
            const fraction = rawTer > 0.5 ? rawTer / 100 : rawTer;
            if (fraction >= 0.0001 && fraction <= 0.05) {
              result.ter = fraction;
            }
          }
        }

        if (result.quote || result.holdings || result.ter) return result;
      } catch {
        // Parsing JSON raté → on continue
      }
    }

    // ─── 2. Embedded JSON blobs ────────────────────────────────────────────────
    // Cherche des objets JSON contenant des données de cotation
    const jsonBlobs = result.quote ? [] : html.matchAll(/"lastPrice"\s*:\s*([\d.]+)/g);
    for (const m of jsonBlobs) {
      const price = parseNum(m[1]);
      if (price && price > 0) {
        result.quote = { price };
        break;
      }
    }

    // ─── 3. HTML classique ────────────────────────────────────────────────────
    if (!result.quote) {
      // Prix courant — différents sélecteurs CSS utilisés par Boursorama/Boursobank
      const pricePatterns = [
        /class="[^"]*faceplate__price[^"]*"[^>]*>\s*<[^>]+>\s*([\d\s,.]+)/,
        /class="[^"]*c-instrument__value[^"]*"[^>]*>\s*([\d\s,.]+)/,
        /"lastPrice"\s*:\s*([\d.]+)/,
        /"price"\s*:\s*([\d.]+)/,
        /data-value="([\d.]+)"/,
      ];

      for (const pat of pricePatterns) {
        const price = extractNum(html, pat);
        if (price && price > 0) {
          result.quote = { price };
          break;
        }
      }
    }

    // ─── 4. TER depuis le HTML ─────────────────────────────────────────────────
    if (!result.ter) {
      const terPatterns = [
        /(?:Frais\s+de\s+gestion|Frais\s+courants|Total\s+Expense\s+Ratio|TER)\s*(?:<[^>]*>)*\s*([\d,.]+)\s*%/i,
        /(?:frais|gestion|expense)[^<]*(?:<[^>]*>)*\s*([\d,.]+)\s*%/i,
      ];
      for (const pat of terPatterns) {
        const m = html.match(pat);
        if (m?.[1]) {
          const pct = parseNum(m[1]);
          if (pct !== undefined && pct > 0 && pct < 5) {
            // Convertir en fraction décimale
            result.ter = pct / 100;
            break;
          }
        }
      }
    }

    // ─── 5. Composition depuis le HTML ────────────────────────────────────────
    if (!result.holdings) {
      // Essaie de trouver un tableau de composition
      const holdingPattern =
        /<tr[^>]*>[\s\S]*?<td[^>]*>([\w\s&;-]{3,60})<\/td>[\s\S]*?<td[^>]*>([\d,.]+)\s*%/g;
      const holdings: BoursobankHolding[] = [];
      let hm: RegExpExecArray | null;
      while ((hm = holdingPattern.exec(html)) !== null && holdings.length < 10) {
        const name = hm[1].trim().replace(/&amp;/g, "&");
        const weight = parseNum(hm[2]);
        if (name.length > 2 && weight !== undefined && weight > 0 && weight <= 100) {
          holdings.push({ name, weight });
        }
      }
      if (holdings.length > 0) result.holdings = holdings;
    }

    return result;
  } catch (e: unknown) {
    result.error = e instanceof Error ? e.message : "Erreur réseau";
    return result;
  }
}
