import { DEFAULT_PORTFOLIO } from "@/lib/constants";
import type { PeaTarget } from "@/lib/pea-holdings";

/** Clé du navigateur où la cible choisie est enregistrée */
export const TARGET_KEY = "pea_target";

/** Cible proposée tant que l'utilisateur n'a pas choisi la sienne */
export const DEFAULT_TARGET: PeaTarget = Object.fromEntries(
  DEFAULT_PORTFOLIO.holdings.map((h) => [h.isin, Math.round(h.allocation * 100)]),
);
