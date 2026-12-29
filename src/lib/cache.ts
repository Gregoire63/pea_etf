import type { EtfRankedEntry } from "@/types/etf";

/**
 * Résultat utilisable faute de mieux, une source étant en panne. Lancé comme une erreur
 * dans un cache durable, il n'y est pas écrit : le dernier résultat complet reste servi.
 */
export class PartialResult<T> extends Error {
  readonly name = "PartialResult";
  constructor(
    readonly value: T,
    message: string,
  ) {
    super(message);
  }
}

/** Par le nom et non instanceof : chaque page compilée a sa propre copie de la classe. */
export function isPartial(error: unknown): error is PartialResult<unknown> {
  return error instanceof Error && error.name === "PartialResult";
}

// globalThis survit au hot-reload (HMR) et aux re-évaluations de module par Turbopack.
// Sans ça, chaque navigation en dev perd le cache et relance le scraping.
const g = globalThis as unknown as {
  __etfCache?: { data: EtfRankedEntry[]; timestamp: number } | null;
};

// Courte : la copie durable est dans le cache de données de Next (voir etf-data.ts)
const CACHE_DURATION_MS = 10 * 60 * 1000;

export function getCachedEtfs(): EtfRankedEntry[] | null {
  const cached = g.__etfCache;
  if (!cached) return null;
  if (Date.now() - cached.timestamp > CACHE_DURATION_MS) {
    g.__etfCache = null;
    return null;
  }
  return cached.data;
}

export function setCachedEtfs(data: EtfRankedEntry[]): void {
  g.__etfCache = { data, timestamp: Date.now() };
}

export function getCacheTimestamp(): string | null {
  if (!g.__etfCache) return null;
  return new Date(g.__etfCache.timestamp).toISOString();
}

/** Invalide le cache pour forcer un refresh complet au prochain appel. */
export function clearCache(): void {
  g.__etfCache = null;
}
