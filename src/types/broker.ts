/**
 * IDs des courtiers connus (hardcodes dans pea-brokers.ts).
 * Les courtiers decouverts dynamiquement utilisent des IDs string arbitraires.
 */
export type KnownBrokerId =
  | "trade-republic"
  | "xtb"
  | "interactive-brokers"
  | "fortuneo"
  | "boursobank"
  | "bourse-direct"
  | "saxo-banque"
  | "yomoni"
  | "ramify"
  | "easybourse"
  | "hello-bank"
  | "monabanq"
  | "credit-agricole"
  | "bnp-paribas"
  | "societe-generale"
  | "lcl"
  | "credit-mutuel"
  | "caisse-epargne"
  | "banque-populaire"
  | "goodvest"
  | "nalo";

/**
 * Accepte les IDs connus + les IDs decouverts dynamiquement.
 * Utiliser KnownBrokerId quand on a besoin de type-checking strict.
 */
export type BrokerId = KnownBrokerId | (string & {});
