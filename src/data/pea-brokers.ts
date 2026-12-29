/**
 * Données comparatives des courtiers PEA en France.
 *
 * Ce fichier centralise les informations sur chaque courtier :
 * frais, fonctionnalités, avantages, inconvénients et sources.
 *
 * Chaque champ porte une date de dernière vérification (`lastChecked`)
 * pour faciliter la maintenance et la mise à jour dynamique.
 *
 * Sources : pages tarifaires officielles, comparatifs finance-heros.fr,
 * avenuedesinvestisseurs.fr, sinvestir.fr, cafedelabourse.com.
 */

import type { Envelope } from "@/lib/constants";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export type BrokerType = "courtier" | "banque_en_ligne" | "neocourtier" | "gestion_pilotee" | "banque_traditionnelle";

// ── Modèle de calcul de frais (data-driven) ──────────────────────────────

export type FeeModel =
  /** 0 € (ex: XTB, gestion pilotée) */
  | { type: "free" }
  /** Montant fixe par ordre (ex: Trade Republic 1 €) */
  | { type: "fixed"; amount: number }
  /** Pourcentage avec min/max optionnels (ex: Saxo 0.08 %, min 2 €) */
  | { type: "percentage"; rate: number; min?: number; max?: number }
  /** Paliers : si montant ≤ upTo → fee fixe ; au-delà du dernier palier → aboveRate % */
  | {
      type: "tiered";
      tiers: Array<{ upTo: number; fee: number }>;
      aboveRate?: number;
      /** Plafond en part de l'ordre (0.005 = 0,50 %, plafond appliqué dans un PEA) */
      capRate?: number;
    }
  /** Premier ordre du mois gratuit, puis afterFirst s'applique (ex: Fortuneo) */
  | { type: "first_free_monthly"; afterFirst: FeeModel };

export interface FeeRange {
  /** Frais minimum en € ou % */
  min: number;
  /** Frais maximum en € ou % (peut être identique à min si fixe) */
  max: number;
  /** Unité : "EUR" pour montant fixe, "%" pour pourcentage */
  unit: "EUR" | "%";
  /** Détail textuel pour les cas complexes */
  detail: string;
}

export interface ManagedProfile {
  /** Nom du profil (ex: "Prudent", "Équilibré", "Dynamique", "Offensif") */
  name: string;
  /** Niveau de risque SRRI (1-7) */
  risk: number;
  /** Horizon d'investissement minimum recommandé (années) */
  minHorizon: number;
  /** Performance nette 2024 en décimal (0.05 = +5 %), null si non disponible */
  perf2024: number | null;
  /** Performance nette 2025 en décimal, null si non disponible */
  perf2025: number | null;
}

export interface ManagedOption {
  /** Société de gestion (ex: "Amundi", "Arkea AM", "LBP AM") */
  gestionnaire: string;
  /** Type de frais : fixe, performance, ou hybride */
  feeType: "fixed" | "performance" | "hybrid";
  /** Frais fixes annuels (en %) — null si uniquement à la performance */
  annualFee: FeeRange | null;
  /** Frais de surperformance en décimal (0.15 = 15 %) — null si aucun */
  performanceFee: number | null;
  /** Profils d'investissement disponibles */
  profiles: ManagedProfile[];
  /** Investissement minimum en € */
  minInvestment: number;
  /** Peut-on mixer gestion libre + profilée dans le même PEA ? */
  canMixWithLibre: boolean;
  /** Description courte de l'offre */
  detail: string;
}

export interface PromotionalOffer {
  description: string;
  validUntil: string | null;
  conditions: string;
}

export interface PeaBroker {
  /** Identifiant unique du courtier (slug) */
  id: string;
  /** Nom commercial */
  name: string;
  /** Type de service */
  type: BrokerType;
  /** URL du site officiel */
  website: string;
  /** URL de la page PEA spécifique */
  peaUrl: string;
  /** URL de la page tarifaire (si différente de peaUrl) */
  tariffUrl?: string;
  /** Pays du siège */
  country: string;
  /** Régulateur (AMF, BaFin, etc.) */
  regulator: string;
  /** Logo URL ou nom de fichier (pour l'UI) */
  logo?: string;

  // ── Modèle de calcul (data-driven) ────────────────────────────────────
  /** Modèle de calcul des frais de courtage Euronext pour estimateTradeFee(). */
  feeModel: FeeModel;
  /** Label court des frais pour le sélecteur de courtier (ex: "0,99 € (< 500 €)"). */
  feeShortLabel: string;
  /** Montant minimum effectif pour un ordre (en €), tenant compte du DCA. */
  effectiveMinOrder: number;

  // ── Frais ──────────────────────────────────────────────────────────────
  fees: {
    /** Frais d'ouverture */
    opening: FeeRange;
    /** Frais de tenue de compte / garde annuels */
    custody: FeeRange;
    /** Frais de courtage par ordre (Euronext) */
    orderEuronext: FeeRange;
    /** Frais de courtage hors Euronext (bourses EU) */
    orderOtherEU: FeeRange | null;
    /** Frais d'inactivité */
    inactivity: FeeRange;
    /** Frais de transfert sortant (par ligne) */
    transferOut: FeeRange;
    /** Frais de gestion annuels (gestion pilotée uniquement) */
    managementFee: FeeRange | null;
    /** Frais de change sur devises non-EUR */
    currencyFee: FeeRange | null;
  };

  // ── Fonctionnalités ────────────────────────────────────────────────────
  features: {
    /** Nombre d'actions éligibles PEA */
    stockCount: number | null;
    /** Nombre d'ETF éligibles PEA */
    etfCount: number | null;
    /** Plans d'investissement programmés gratuits */
    freeSavingsPlan: boolean;
    /** Fractions d'actions disponibles */
    fractionalShares: boolean;
    /** Rémunération des espèces (taux brut annuel) */
    cashInterestRate: number | null;
    /** PEA Jeune (18-25 ans) disponible */
    peaJeune: boolean;
    /** PEA-PME disponible */
    peaPme: boolean;
    /** Transfert entrant PEA possible */
    transferIn: boolean;
    /** Ordre minimum en € */
    minOrderAmount: number | null;
    /** Application mobile */
    mobileApp: boolean;
    /** Interface web */
    webPlatform: boolean;
    /** Outils d'analyse/graphiques avancés */
    advancedTools: boolean;
    /** Partenariats ETF (liste gratuite ou remboursée) */
    etfPartnerships: string | null;
  };

  // ── Avantages / Inconvénients ──────────────────────────────────────────
  pros: string[];
  cons: string[];

  // ── Offres promotionnelles en cours ────────────────────────────────────
  promotions: PromotionalOffer[];

  // ── Métadonnées de mise à jour ─────────────────────────────────────────
  /** Date de dernière vérification complète (ISO 8601) */
  lastChecked: string;
  /** Sources utilisées pour la vérification */
  sources: string[];

  /** Enveloppes disponibles chez ce courtier */
  envelopes: Envelope[];

  /** Gestion profilée optionnelle (null si non proposée) */
  managedOption: ManagedOption | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Données
// ─────────────────────────────────────────────────────────────────────────────

const FREE: FeeRange = { min: 0, max: 0, unit: "EUR", detail: "Gratuit" };

export const PEA_BROKERS: PeaBroker[] = [
  // ── Trade Republic ──────────────────────────────────────────────────────
  {
    id: "trade-republic",
    name: "Trade Republic",
    type: "neocourtier",
    feeModel: { type: "fixed", amount: 1 },
    feeShortLabel: "DCA gratuit",
    effectiveMinOrder: 1,
    website: "https://traderepublic.com/fr-fr",
    peaUrl: "https://traderepublic.com/fr-fr/pea",
    tariffUrl: "https://traderepublic.com/fr-fr/tarification",
    country: "Allemagne",
    regulator: "BaFin / AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 1, max: 1, unit: "EUR", detail: "1 € fixe par ordre, 0 € via plan programmé" },
      orderOtherEU: { min: 1, max: 1, unit: "EUR", detail: "1 € fixe" },
      inactivity: FREE,
      transferOut: { min: 25, max: 25, unit: "EUR", detail: "25 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 11400,
      etfCount: 2000,
      freeSavingsPlan: true,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: true,
      minOrderAmount: 1,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "1 € par ordre fixe, plans programmés gratuits",
      "Interface mobile épurée et intuitive",
      "Très large choix de titres (11 400+)",
      "Pas de frais de garde ni d'inactivité",
      "Plans d'investissement automatiques sans frais",
    ],
    cons: [
      "Pas encore de fractions d'actions sur PEA (prévu courant 2026)",
      "Outils d'analyse limités",
      "Pas de PEA-PME ni PEA Jeune",
      "Espèces PEA non rémunérées",
      "Service client parfois lent",
    ],
    promotions: [],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://traderepublic.com/fr-fr/pea",
      "https://traderepublic.com/fr-fr/tarification",
      "https://avenuedesinvestisseurs.fr/avis-pea-trade-republic/",
      "https://finance-heros.fr/avis-courtier/avis-trade-republic/",
    ],
    managedOption: null,
  },

  // ── XTB ─────────────────────────────────────────────────────────────────
  {
    id: "xtb",
    name: "XTB",
    feeModel: { type: "free" },
    feeShortLabel: "0 € (< 100k€/mois)",
    effectiveMinOrder: 10,
    type: "courtier",
    website: "https://www.xtb.com/fr",
    peaUrl: "https://www.xtb.com/fr/pea",
    tariffUrl: "https://www.xtb.com/fr/pea#tarification",
    country: "Pologne",
    regulator: "KNF / AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0, max: 0, unit: "EUR", detail: "0 % jusqu'à 100 000 €/mois, puis 0.20 %" },
      orderOtherEU: { min: 0, max: 0, unit: "EUR", detail: "0 % jusqu'à 100 000 €/mois, puis 0.20 %" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, plafonné à 150 €" },
      managementFee: null,
      currencyFee: { min: 0.50, max: 0.50, unit: "%", detail: "0.50 % sur devises non-EUR" },
    },
    features: {
      stockCount: 1600,
      etfCount: 280,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: false,
      minOrderAmount: 10,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: null,
    },
    pros: [
      "0 % de commission jusqu'à 100 000 €/mois — le moins cher du marché",
      "Aucun frais de garde, ouverture, clôture ni inactivité",
      "Plateforme xStation avec outils d'analyse avancés",
      "Dépôt minimum très faible (10 €)",
      "Régulé AMF",
    ],
    cons: [
      "Transfert entrant PEA pas encore disponible (prévu 2026)",
      "Offre ETF plus limitée que la concurrence (280 ETF)",
      "Pas de fractions d'actions",
      "Pas de plans d'investissement programmés",
      "PEA lancé récemment, peu de recul",
      "Frais de change de 0.50 % sur devises non-EUR",
    ],
    promotions: [],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.xtb.com/fr/pea",
      "https://avenuedesinvestisseurs.fr/avis-pea-xtb/",
      "https://pea.fr/courtiers/pea-xtb-avis-2026/",
    ],
    managedOption: null,
  },

  // ── Interactive Brokers ─────────────────────────────────────────────────
  {
    id: "interactive-brokers",
    name: "Interactive Brokers",
    feeModel: { type: "percentage", rate: 0.0005, min: 1.25, max: 29 },
    feeShortLabel: "0,05 % (min 1,25 €)",
    effectiveMinOrder: 50,
    type: "courtier",
    website: "https://www.interactivebrokers.ie/fr",
    peaUrl: "https://www.interactivebrokers.ie/fr/accounts/plan-depargne-en-action-accounts.php",
    tariffUrl: "https://www.interactivebrokers.ie/fr/trading/commissions-invest-background.php",
    country: "États-Unis / Irlande",
    regulator: "CBI / SEC / AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 1.25, max: 29, unit: "EUR", detail: "0.05 % par ordre, min 1.25 €, max 29 €" },
      orderOtherEU: { min: 1.25, max: 29, unit: "EUR", detail: "0.05 % identique sur toutes les bourses EU" },
      inactivity: FREE,
      transferOut: FREE,
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 30000,
      etfCount: 5000,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: null,
    },
    pros: [
      "Accès à TOUTES les bourses européennes au même tarif (0.05 %)",
      "Le moins cher pour les gros ordres (plafonné à 29 €)",
      "Univers d'investissement le plus large (30 000+ titres)",
      "Outils professionnels (TWS, analyse, screeners)",
      "Transfert entrant et sortant gratuit",
    ],
    cons: [
      "Minimum 1.25-3 € par ordre — pas le moins cher pour petits ordres",
      "Interface complexe, courbe d'apprentissage",
      "Pas de PEA Jeune ni PEA-PME",
      "Pas de plans d'investissement programmés",
      "Support client en anglais principalement",
    ],
    promotions: [],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.interactivebrokers.ie/fr/accounts/plan-depargne-en-action-accounts.php",
      "https://pea.fr/courtiers/pea-interactive-brokers-avis-2026/",
      "https://finance-heros.fr/meilleur-pea/",
    ],
    managedOption: null,
  },

  // ── Fortuneo ────────────────────────────────────────────────────────────
  {
    id: "fortuneo",
    name: "Fortuneo",
    feeModel: { type: "first_free_monthly", afterFirst: { type: "tiered", tiers: [{ upTo: 500, fee: 1.95 }], aboveRate: 0.0035 } },
    feeShortLabel: "1er ordre gratuit/mois",
    effectiveMinOrder: 50,
    type: "banque_en_ligne",
    website: "https://www.fortuneo.fr",
    peaUrl: "https://www.fortuneo.fr/bourse",
    tariffUrl: "https://www.fortuneo.fr/compte-titres-bourse/tarifs-bourse",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0, max: 20, unit: "EUR", detail: "Starter : 1er ordre/mois gratuit < 500 €, 0.35 % au-delà. Optimum : 1er ordre/mois gratuit > 500 €, 1.95 € sinon" },
      orderOtherEU: { min: 0.20, max: 0.50, unit: "%", detail: "0.20 % min 15 € hors Euronext" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 8000,
      etfCount: 1000,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: "Amundi : 1er ordre ETF remboursé/mois (800 € – 100 000 €)",
    },
    pros: [
      "1er ordre mensuel gratuit (< 500 € ou > 500 € selon formule)",
      "Banque en ligne complète (compte courant + PEA)",
      "PEA Jeune et PEA-PME disponibles",
      "Partenariat Amundi : 1er ordre ETF remboursé/mois",
      "Interface claire, bon service client",
      "Transfert entrant possible",
    ],
    cons: [
      "Frais plus élevés que XTB/Trade Republic pour ordres fréquents",
      "Hors Euronext : minimum 15 € par ordre",
      "Pas de fractions d'actions",
      "Pas de plans programmés automatiques",
    ],
    promotions: [
      {
        description: "1er achat ETF Amundi remboursé chaque mois (800 € - 100 000 €)",
        validUntil: "2026-03-31",
        conditions: "Ordre d'achat entre 800 € et 100 000 € sur ETF Amundi éligible",
      },
    ],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.fortuneo.fr/bourse",
      "https://avenuedesinvestisseurs.fr/avis-fortuneo-bourse-pea-cto/",
      "https://nexipa.com/bourse/avis-pea-fortuneo/",
    ],
    managedOption: {
      gestionnaire: "Arkea Investment Services",
      feeType: "hybrid",
      annualFee: null,
      performanceFee: 0.15,
      profiles: [
        { name: "Dynamique", risk: 6, minHorizon: 5, perf2024: null, perf2025: null },
      ],
      minInvestment: 30000,
      canMixWithLibre: false,
      detail: "Gestion sous mandat PEA : profil Dynamique uniquement, OPCVM sélectionnés par Arkea IS. Frais OPCVM ~1-3 %/an + 15 % commission de surperformance.",
    },
  },

  // ── BoursoBank (ex-Boursorama) ──────────────────────────────────────────
  {
    id: "boursobank",
    name: "BoursoBank",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 1.99 }], aboveRate: 0.006, capRate: 0.005 },
    feeShortLabel: "0,50 % max, 0 € sur la sélection Amundi",
    effectiveMinOrder: 100,
    type: "banque_en_ligne",
    website: "https://www.boursobank.com",
    peaUrl: "https://www.boursobank.com/bourse/pea-plan-epargne-actions",
    tariffUrl: "https://www.boursobank.com/bourse/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0.50, max: 0.50, unit: "%", detail: "PEA : 1,99 € jusqu'à 500 €, plafonné à 0,50 % de l'ordre (offre Découverte)" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "PEA : plafonné à 0,50 % de l'ordre, ordre minimum 2 500 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 8000,
      etfCount: 800,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: 100,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: "BoursoMarkets : sélection d'ETF Amundi à 0 € de frais à l'achat",
    },
    pros: [
      "Banque en ligne complète (compte courant, épargne, crédit + PEA)",
      "BoursoMarkets : sélection d'ETF Amundi à 0 € de frais à l'achat",
      "PEA Jeune et PEA-PME disponibles",
      "Gestion profilée optionnelle disponible",
      "Très large base de clients, fiabilité",
      "Transfert entrant possible",
      "Pas de frais de garde ni d'inactivité",
    ],
    cons: [
      "Frais de courtage élevés hors BoursoMarkets : jusqu'à 0,50 % de l'ordre dans un PEA",
      "Ordre minimum de 100 € à l'achat d'un ETF",
      "ETF iShares payants depuis le 5 octobre 2026",
      "Pas adapté aux petits ordres",
      "Pas d'outils d'analyse avancés",
      "Pas de plans programmés sans frais",
    ],
    promotions: [
      {
        description: "BoursoMarkets : sélection d'ETF Amundi à 0 € de frais à l'achat (vente au tarif normal)",
        validUntil: null,
        conditions: "Ordre d'achat minimum 100 €, sur les ETF de la sélection BoursoMarkets",
      },
    ],
    lastChecked: "2026-03-03",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.boursobank.com/bourse/pea-plan-epargne-actions",
      "https://finance-heros.fr/avis-courtier/avis-boursorama-pea-compte-titre/",
      "https://avenuedesinvestisseurs.fr/pea-fortuneo-ou-boursobank/",
    ],
    managedOption: {
      gestionnaire: "Amundi",
      feeType: "fixed",
      annualFee: { min: 1.20, max: 1.20, unit: "%", detail: "1,20 %/an tout compris (gestion + frais sous-jacents)" },
      performanceFee: null,
      profiles: [
        { name: "Prudent", risk: 3, minHorizon: 3, perf2024: 0.048, perf2025: null },
        { name: "Équilibré", risk: 4, minHorizon: 5, perf2024: 0.076, perf2025: null },
        { name: "Dynamique", risk: 5, minHorizon: 5, perf2024: 0.102, perf2025: null },
        { name: "Offensif", risk: 6, minHorizon: 8, perf2024: 0.128, perf2025: null },
      ],
      minInvestment: 100,
      canMixWithLibre: true,
      detail: "Gestion profilée PEA par Amundi. 4 profils de risque, mix libre + profilée possible dans le même PEA. Frais tout compris 1,20 %/an.",
    },
  },

  // ── Bourse Direct ───────────────────────────────────────────────────────
  {
    id: "bourse-direct",
    name: "Bourse Direct",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 0.99 }, { upTo: 1000, fee: 1.90 }, { upTo: 2000, fee: 3.80 }], aboveRate: 0.0009 },
    feeShortLabel: "0,99 € (< 500 €)",
    effectiveMinOrder: 50,
    type: "courtier",
    website: "https://www.boursedirect.fr",
    peaUrl: "https://www.boursedirect.fr/fr/bourse/tarifs",
    tariffUrl: "https://www.boursedirect.fr/fr/bourse/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0.99, max: 9, unit: "EUR", detail: "0.99 € < 500 €, 1.90 € < 1 000 €, 3.80 € < 2 000 €, 0.09 % au-delà" },
      orderOtherEU: { min: 0.15, max: 0.15, unit: "%", detail: "0.15 % min 15 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 15000,
      etfCount: 1500,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: "iShares : frais plafonnés 0.99 €/ordre. Amundi : 1er ordre ETF remboursé/mois",
    },
    pros: [
      "Frais parmi les plus bas des courtiers historiques français",
      "Offre iShares : ordres ETF plafonnés à 0.99 € (jusqu'en sept. 2026)",
      "Offre Amundi : 1er ordre ETF remboursé/mois",
      "PEA Jeune, PEA-PME disponibles",
      "Courtier français historique, fiable",
      "Transfert entrant possible avec remboursement frais",
    ],
    cons: [
      "Interface vieillissante",
      "Application mobile basique",
      "Hors Euronext : minimum 15 € par ordre",
      "Pas de fractions d'actions",
      "Pas de plans programmés automatiques",
    ],
    promotions: [
      {
        description: "ETF iShares : frais plafonnés à 0.99 € par ordre d'achat",
        validUntil: "2026-09-15",
        conditions: "Sur la sélection ETF iShares éligibles PEA",
      },
      {
        description: "Amundi : 1er ordre d'achat ETF remboursé chaque mois",
        validUntil: "2026-04-30",
        conditions: "Ordre entre 200 € et 100 000 € sur ETF Amundi éligible",
      },
      {
        description: "Jusqu'à 300 € de frais offerts pour ouverture/transfert",
        validUntil: null,
        conditions: "Code « 30ans », valorisation min 100 €",
      },
    ],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.boursedirect.fr/fr/bourse/tarifs",
      "https://avenuedesinvestisseurs.fr/avis-pea-bourse-direct/",
      "https://www.boursedirect.fr/fr/etf/offres/ishares",
    ],
    managedOption: null,
  },

  // ── Saxo Banque ─────────────────────────────────────────────────────────
  {
    id: "saxo-banque",
    name: "Saxo Banque",
    feeModel: { type: "percentage", rate: 0.0008, min: 2 },
    feeShortLabel: "0,08 % (min 2 €)",
    effectiveMinOrder: 50,
    type: "courtier",
    website: "https://www.home.saxo/fr-fr",
    peaUrl: "https://www.home.saxo/fr-fr/accounts/pea",
    tariffUrl: "https://www.home.saxo/fr-fr/rates-and-conditions/stocks/commissions",
    country: "Danemark",
    regulator: "DFSA / AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 2, max: 2, unit: "EUR", detail: "0.08 % par ordre, minimum 2 €" },
      orderOtherEU: { min: 2, max: 2, unit: "EUR", detail: "0.08 % par ordre, minimum 2 €" },
      inactivity: FREE,
      transferOut: { min: 0, max: 150, unit: "EUR", detail: "Remboursé à 100% jusqu'à 150 € (offre en cours)" },
      managementFee: null,
      currencyFee: { min: 0.25, max: 0.25, unit: "%", detail: "0.25 % sur devises non-EUR" },
    },
    features: {
      stockCount: 10000,
      etfCount: 3000,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: "0 frais sur 70 actions sélectionnées (CAC 40 + 30 EU) jusqu'au 31/12/2026",
    },
    pros: [
      "Frais compétitifs (0.08 %, min 2 €)",
      "Offre 2026 : 0 frais sur 70 actions sélectionnées (CAC 40 + 30 EU)",
      "Plateforme SaxoTraderPRO très complète",
      "Large choix d'ETF (3000+)",
      "Transfert entrant : frais remboursés jusqu'à 150 €",
    ],
    cons: [
      "Minimum 2 € par ordre (peu adapté aux très petits ordres)",
      "Pas de PEA Jeune",
      "Pas de fractions d'actions",
      "Interface peut sembler complexe pour débutants",
      "Frais de change sur devises non-EUR",
    ],
    promotions: [
      {
        description: "0 frais de courtage sur 70 actions sélectionnées (CAC 40 + 30 EU)",
        validUntil: "2026-12-31",
        conditions: "Nouveaux clients ou clients sans PEA chez Saxo depuis 01/2025",
      },
    ],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.home.saxo/fr-fr/accounts/pea",
      "https://www.home.saxo/fr-fr/content/commentaries/pr/press-release/saxo-banque-devoile-son-pea-sans-frais-26022026",
      "https://investimieux.com/avis-pea-saxo/",
    ],
    managedOption: null,
  },

  // ── Yomoni ──────────────────────────────────────────────────────────────
  {
    id: "yomoni",
    name: "Yomoni",
    feeModel: { type: "free" },
    feeShortLabel: "Gestion pilotée 1,60 %/an",
    effectiveMinOrder: 0,
    type: "gestion_pilotee",
    website: "https://www.yomoni.fr",
    peaUrl: "https://www.yomoni.fr/investir/plan-epargne-actions-pea",
    tariffUrl: "https://www.yomoni.fr/tarifs",
    country: "France",
    regulator: "AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: FREE,
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: FREE,
      managementFee: { min: 1.60, max: 1.60, unit: "%", detail: "1.60 %/an tout compris (gestion + frais ETF)" },
      currencyFee: null,
    },
    features: {
      stockCount: null,
      etfCount: null,
      freeSavingsPlan: true,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: true,
      minOrderAmount: 1000,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Gestion 100 % pilotée — aucune action à faire",
      "Portefeuille ETF diversifié optimisé par des experts",
      "Frais tout compris (1.60 %/an) sans surprise",
      "Performance moyenne +8 %/an depuis 2016",
      "Transfert entrant gratuit",
    ],
    cons: [
      "Pas de gestion libre (pas de choix de titres)",
      "Frais plus élevés que la gestion libre (1.60 %/an)",
      "Minimum 1 000 € pour ouvrir",
      "Pas de PEA Jeune ni PEA-PME",
      "Univers d'investissement limité aux ETF choisis par Yomoni",
    ],
    promotions: [],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.yomoni.fr/investir/plan-epargne-actions-pea",
      "https://avenuedesinvestisseurs.fr/yomoni-avis-gestion-pilotee/",
      "https://finance-heros.fr/avis-yomoni/",
    ],
    managedOption: null,
  },

  // ── Ramify ──────────────────────────────────────────────────────────────
  {
    id: "ramify",
    name: "Ramify",
    feeModel: { type: "free" },
    feeShortLabel: "Gestion pilotée 1,20 %/an",
    effectiveMinOrder: 0,
    type: "gestion_pilotee",
    website: "https://www.ramify.fr",
    peaUrl: "https://www.ramify.fr/produits/pea",
    tariffUrl: "https://www.ramify.fr/tarifs",
    country: "France",
    regulator: "AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: FREE,
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: FREE,
      managementFee: { min: 1.20, max: 1.60, unit: "%", detail: "1.20 % à 1.60 %/an selon montant investi" },
      currencyFee: null,
    },
    features: {
      stockCount: null,
      etfCount: null,
      freeSavingsPlan: true,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: true,
      minOrderAmount: 50000,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Gestion conseillée par des experts (portefeuille ETF)",
      "Frais dégressifs à partir de 1.20 %/an",
      "Transfert dès 5 000 € (ouverture dès 50 000 €)",
      "Absence de frais cachés (entrée, sortie, arbitrage)",
    ],
    cons: [
      "Ticket d'entrée élevé : 50 000 € pour ouvrir",
      "Pas de gestion libre",
      "Pas de PEA Jeune ni PEA-PME",
      "Offre récente, peu de recul",
    ],
    promotions: [],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.ramify.fr/produits/pea",
      "https://www.ramify.fr/tarifs",
      "https://avenuedesinvestisseurs.fr/avis-ramify-gestion-pilotee/",
      "https://sinvestir.fr/avis-pea-ramify/",
    ],
    managedOption: null,
  },

  // ── EasyBourse ──────────────────────────────────────────────────────────
  {
    id: "easybourse",
    name: "EasyBourse",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 2 }], aboveRate: 0.0045 },
    feeShortLabel: "2 € (≤ 500 €) ou 0,45 %",
    effectiveMinOrder: 100,
    type: "courtier",
    website: "https://www.easybourse.com",
    peaUrl: "https://www.easybourse.com",
    tariffUrl: "https://www.easybourse.com/offre-tarifaire",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 2, max: 10, unit: "EUR", detail: "Découverte/Premium : 2 € ≤ 500 €, 0.45 % au-delà. Expert : 9 € ≤ 5 000 €, 0.20 % au-delà" },
      orderOtherEU: { min: 0.20, max: 0.50, unit: "%", detail: "Variable selon place" },
      inactivity: { min: 0, max: 5, unit: "EUR", detail: "0 € (EasyStart 18-30 ans), 3 €/mois (Découverte/Premium), 5 €/mois (Expert)" },
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 10000,
      etfCount: 800,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Filiale de La Banque Postale — solidité institutionnelle",
      "PEA Jeune et PEA-PME disponibles",
      "Offres promotionnelles régulières (frais offerts à l'ouverture)",
    ],
    cons: [
      "Frais d'inactivité de 3 €/mois si aucun ordre (Découverte/Premium)",
      "Service client noté 2.1/5 sur Trustpilot",
      "Interface datée",
      "Moins compétitif que les néo-courtiers",
    ],
    promotions: [
      {
        description: "Jusqu'à 500 € de frais remboursés à l'ouverture/transfert",
        validUntil: "2026-04-30",
        conditions: "Nouveaux comptes ouverts entre 01/01/2026 et 30/04/2026",
      },
    ],
    lastChecked: "2026-03-02",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.easybourse.com/offre-tarifaire",
      "https://www.francetransactions.com/bourse/pea/pea-easybourse.html",
      "https://sinvestir.fr/ouvrir-un-pea-comparatif-banque-courtier-en-ligne/",
    ],
    managedOption: {
      gestionnaire: "La Banque Postale Asset Management",
      feeType: "fixed",
      annualFee: { min: 0.40, max: 1.20, unit: "%", detail: "0,40 % à 1,20 %/an selon le profil et le montant investi" },
      performanceFee: null,
      profiles: [
        { name: "Prudent", risk: 3, minHorizon: 3, perf2024: null, perf2025: null },
        { name: "Équilibré", risk: 4, minHorizon: 5, perf2024: null, perf2025: null },
        { name: "Dynamique", risk: 5, minHorizon: 5, perf2024: null, perf2025: null },
        { name: "Offensif", risk: 6, minHorizon: 8, perf2024: null, perf2025: null },
      ],
      minInvestment: 10000,
      canMixWithLibre: false,
      detail: "Gestion sous mandat PEA via La Banque Postale. 4 profils, investissement min 10 000 € à 75 000 € selon profil.",
    },
  },

  // ── Hello Bank! (BNP Paribas en ligne) ────────────────────────────────────
  {
    id: "hello-bank",
    name: "Hello Bank!",
    type: "banque_en_ligne",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 1.75 }, { upTo: 2000, fee: 5 }], aboveRate: 0.005 },
    feeShortLabel: "1,75 € (< 500 €)",
    effectiveMinOrder: 50,
    website: "https://www.hellobank.fr",
    peaUrl: "https://www.hellobank.fr/placements/bourse/pea",
    tariffUrl: "https://www.hellobank.fr/placements/bourse/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 1.75, max: 5, unit: "EUR", detail: "Start : 1,75 € ≤ 500 €, 5 € ≤ 2 000 €, 0,50 % au-delà" },
      orderOtherEU: { min: 0.25, max: 0.50, unit: "%", detail: "0,25 % à 0,50 % selon place" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 5000,
      etfCount: 600,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Banque en ligne complète adossée à BNP Paribas",
      "Frais compétitifs pour une banque (1,75 € < 500 €)",
      "PEA Jeune et PEA-PME disponibles",
      "Pas de frais de garde ni d'inactivité",
      "Transfert entrant possible",
    ],
    cons: [
      "Moins compétitif que les néo-courtiers (Trade Republic, XTB)",
      "Offre ETF plus limitée que les courtiers spécialisés",
      "Pas de fractions d'actions",
      "Pas de plans d'investissement programmés gratuits",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.hellobank.fr/placements/bourse/pea",
      "https://www.hellobank.fr/placements/bourse/tarifs",
      "https://avenuedesinvestisseurs.fr/avis-hello-bank-bourse-pea/",
    ],
    managedOption: null,
  },

  // ── Monabanq (Crédit Mutuel Alliance Fédérale) ────────────────────────────
  {
    id: "monabanq",
    name: "Monabanq",
    type: "banque_en_ligne",
    feeModel: { type: "tiered", tiers: [{ upTo: 1000, fee: 5.50 }], aboveRate: 0.005 },
    feeShortLabel: "5,50 € (< 1 000 €)",
    effectiveMinOrder: 100,
    website: "https://www.monabanq.com",
    peaUrl: "https://www.monabanq.com/fr/placements-bourse/pea",
    tariffUrl: "https://www.monabanq.com/fr/placements-bourse/tarifs-bourse",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 5.50, max: 0.50, unit: "%", detail: "5,50 € ≤ 1 000 €, 0,50 % au-delà" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % min 15 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 3000,
      etfCount: 300,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Banque en ligne du groupe Crédit Mutuel — solidité bancaire",
      "Pas de frais de garde ni d'inactivité",
      "PEA-PME disponible",
      "Interface simple et service client réactif",
    ],
    cons: [
      "Frais de courtage élevés (5,50 € min)",
      "Offre ETF limitée (~300 ETF)",
      "Pas de PEA Jeune",
      "Moins compétitif que les courtiers en ligne spécialisés",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.monabanq.com/fr/placements-bourse/pea",
      "https://www.monabanq.com/fr/placements-bourse/tarifs-bourse",
    ],
    managedOption: null,
  },

  // ── Crédit Agricole (Investore) ───────────────────────────────────────────
  {
    id: "credit-agricole",
    name: "Crédit Agricole",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.0065, min: 8 },
    feeShortLabel: "0,65 % (min 8 €)",
    effectiveMinOrder: 100,
    website: "https://www.credit-agricole.fr",
    peaUrl: "https://www.credit-agricole.fr/particulier/epargne/bourse-investissements/pea.html",
    tariffUrl: "https://www.credit-agricole.fr/particulier/epargne/bourse-investissements/tarifs.html",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.24, max: 0.36, unit: "%", detail: "0,24 % à 0,36 %/an selon Caisse Régionale, min ~10 €" },
      orderEuronext: { min: 8, max: 12, unit: "EUR", detail: "0,65 % par ordre en ligne (min 8 €), en agence : ~12 € min" },
      orderOtherEU: { min: 0.50, max: 0.80, unit: "%", detail: "0,50 % à 0,80 % selon place" },
      inactivity: FREE,
      transferOut: { min: 15, max: 50, unit: "EUR", detail: "15 € à 50 € par ligne selon Caisse Régionale" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 5000,
      etfCount: 500,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Réseau d'agences le plus étendu de France",
      "PEA Jeune et PEA-PME disponibles",
      "Solidité et fiabilité du groupe Crédit Agricole",
      "Accompagnement en agence pour les débutants",
      "Gestion sous mandat disponible via Amundi",
    ],
    cons: [
      "Frais de courtage élevés (0,65 % min 8 €)",
      "Droits de garde annuels (0,24-0,36 %)",
      "Tarifs variables selon la Caisse Régionale",
      "Interface en ligne datée",
      "Pas compétitif pour le DCA régulier",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.credit-agricole.fr/particulier/epargne/bourse-investissements/pea.html",
      "https://www.francetransactions.com/bourse/pea/pea-credit-agricole.html",
    ],
    managedOption: {
      gestionnaire: "Amundi",
      feeType: "fixed",
      annualFee: { min: 1.50, max: 2.50, unit: "%", detail: "1,50 % à 2,50 %/an selon profil (frais de gestion + OPCVM)" },
      performanceFee: null,
      profiles: [
        { name: "Prudent", risk: 3, minHorizon: 3, perf2024: null, perf2025: null },
        { name: "Équilibré", risk: 4, minHorizon: 5, perf2024: null, perf2025: null },
        { name: "Dynamique", risk: 6, minHorizon: 5, perf2024: null, perf2025: null },
      ],
      minInvestment: 5000,
      canMixWithLibre: false,
      detail: "Gestion sous mandat PEA par Amundi via la Caisse Régionale. Frais variables selon profil et montant.",
    },
  },

  // ── BNP Paribas ───────────────────────────────────────────────────────────
  {
    id: "bnp-paribas",
    name: "BNP Paribas",
    type: "banque_traditionnelle",
    feeModel: { type: "tiered", tiers: [{ upTo: 1000, fee: 5.50 }, { upTo: 3000, fee: 11 }], aboveRate: 0.004 },
    feeShortLabel: "5,50 € (< 1 000 €)",
    effectiveMinOrder: 100,
    website: "https://mabanque.bnpparibas",
    peaUrl: "https://mabanque.bnpparibas/fr/gerer/epargne/pea",
    tariffUrl: "https://mabanque.bnpparibas/fr/gerer/epargne/bourse/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.024, max: 0.024, unit: "%", detail: "0,024 %/mois (0,29 %/an) sur encours, min 5,95 €/an" },
      orderEuronext: { min: 5.50, max: 11, unit: "EUR", detail: "5,50 € ≤ 1 000 €, 11 € ≤ 3 000 €, 0,40 % au-delà (en ligne)" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % min 18 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 5000,
      etfCount: 400,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Grande banque française — solidité et réseau d'agences étendu",
      "PEA Jeune et PEA-PME disponibles",
      "Accompagnement en agence",
      "Transfert entrant possible",
    ],
    cons: [
      "Frais de courtage élevés (5,50 € min)",
      "Droits de garde annuels (0,29 %/an)",
      "Offre ETF limitée",
      "Interface bourse datée",
      "Pas compétitif face aux courtiers en ligne",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://mabanque.bnpparibas/fr/gerer/epargne/pea",
      "https://www.francetransactions.com/bourse/pea/pea-bnp-paribas.html",
    ],
    managedOption: null,
  },

  // ── Société Générale ──────────────────────────────────────────────────────
  {
    id: "societe-generale",
    name: "Société Générale",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005, min: 8.50 },
    feeShortLabel: "0,50 % (min 8,50 €)",
    effectiveMinOrder: 100,
    website: "https://www.societegenerale.fr",
    peaUrl: "https://www.societegenerale.fr/particuliers/epargner/investir-en-bourse/pea",
    tariffUrl: "https://www.societegenerale.fr/particuliers/epargner/investir-en-bourse/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.30, max: 0.30, unit: "%", detail: "0,30 %/an sur encours (droits de garde)" },
      orderEuronext: { min: 8.50, max: 8.50, unit: "EUR", detail: "0,50 % par ordre en ligne, minimum 8,50 €" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % min 18 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 4000,
      etfCount: 350,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Grande banque française avec réseau d'agences",
      "PEA Jeune et PEA-PME disponibles",
      "Solidité institutionnelle",
      "Accompagnement conseil en agence",
    ],
    cons: [
      "Frais de courtage élevés (0,50 % min 8,50 €)",
      "Droits de garde annuels (0,30 %)",
      "Offre ETF limitée",
      "Interface bourse basique",
      "Beaucoup plus cher que les courtiers en ligne",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.societegenerale.fr/particuliers/epargner/investir-en-bourse/pea",
      "https://www.francetransactions.com/bourse/pea/pea-societe-generale.html",
    ],
    managedOption: null,
  },

  // ── LCL ────────────────────────────────────────────────────────────────────
  {
    id: "lcl",
    name: "LCL",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005, min: 5 },
    feeShortLabel: "0,50 % (min 5 €)",
    effectiveMinOrder: 100,
    website: "https://www.lcl.fr",
    peaUrl: "https://www.lcl.fr/epargne/bourse/pea",
    tariffUrl: "https://www.lcl.fr/epargne/bourse/tarifs-bourse",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.20, max: 0.20, unit: "%", detail: "0,20 %/an sur encours titres, min 25 €/an" },
      orderEuronext: { min: 5, max: 5, unit: "EUR", detail: "0,50 % par ordre en ligne, minimum 5 €" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % min 15 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 4000,
      etfCount: 350,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Filiale du Crédit Agricole — solidité du groupe",
      "PEA Jeune et PEA-PME disponibles",
      "Frais parmi les plus bas des banques traditionnelles",
      "Transfert entrant possible",
    ],
    cons: [
      "Frais de courtage élevés vs courtiers en ligne (0,50 % min 5 €)",
      "Droits de garde annuels (0,20 %)",
      "Offre ETF limitée",
      "Interface bourse datée",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.lcl.fr/epargne/bourse/pea",
      "https://www.francetransactions.com/bourse/pea/pea-lcl.html",
    ],
    managedOption: null,
  },

  // ── Crédit Mutuel / CIC ───────────────────────────────────────────────────
  {
    id: "credit-mutuel",
    name: "Crédit Mutuel / CIC",
    type: "banque_traditionnelle",
    feeModel: { type: "tiered", tiers: [{ upTo: 1000, fee: 4.95 }], aboveRate: 0.005 },
    feeShortLabel: "4,95 € (< 1 000 €)",
    effectiveMinOrder: 100,
    website: "https://www.creditmutuel.fr",
    peaUrl: "https://www.creditmutuel.fr/fr/particuliers/epargne/pea.html",
    tariffUrl: "https://www.creditmutuel.fr/fr/particuliers/epargne/bourse-tarifs.html",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.20, max: 0.20, unit: "%", detail: "0,20 %/an droits de garde, min ~15 €/an" },
      orderEuronext: { min: 4.95, max: 4.95, unit: "EUR", detail: "4,95 € ≤ 1 000 €, 0,50 % au-delà (tarif en ligne)" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % min 15 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 4000,
      etfCount: 400,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Réseau d'agences dense (Crédit Mutuel + CIC)",
      "Frais parmi les plus compétitifs des banques traditionnelles",
      "PEA Jeune et PEA-PME disponibles",
      "Accompagnement en agence",
    ],
    cons: [
      "Droits de garde annuels (0,20 %)",
      "Frais de courtage plus élevés que les courtiers en ligne",
      "Interface bourse moins ergonomique que les néo-courtiers",
      "Offre ETF limitée",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.creditmutuel.fr/fr/particuliers/epargne/pea.html",
      "https://www.francetransactions.com/bourse/pea/pea-credit-mutuel.html",
    ],
    managedOption: null,
  },

  // ── Caisse d'Épargne ──────────────────────────────────────────────────────
  {
    id: "caisse-epargne",
    name: "Caisse d'Épargne",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005, min: 6 },
    feeShortLabel: "0,50 % (min 6 €)",
    effectiveMinOrder: 100,
    website: "https://www.caisse-epargne.fr",
    peaUrl: "https://www.caisse-epargne.fr/particuliers/epargne/pea/",
    tariffUrl: "https://www.caisse-epargne.fr/particuliers/epargne/bourse/tarifs/",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.25, max: 0.25, unit: "%", detail: "0,25 %/an droits de garde sur encours titres" },
      orderEuronext: { min: 6, max: 6, unit: "EUR", detail: "0,50 % par ordre en ligne via Direct Écureuil Bourse, min 6 €" },
      orderOtherEU: { min: 0.60, max: 0.60, unit: "%", detail: "0,60 % min 18 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 50, unit: "EUR", detail: "15 € à 50 € par ligne selon région" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 3000,
      etfCount: 300,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Réseau d'agences étendu (groupe BPCE)",
      "PEA Jeune et PEA-PME disponibles",
      "Solidité du groupe BPCE (2e groupe bancaire français)",
      "Service Direct Écureuil Bourse pour passer ordres en ligne",
    ],
    cons: [
      "Droits de garde annuels (0,25 %)",
      "Frais de courtage élevés (0,50 % min 6 €)",
      "Offre ETF limitée (~300)",
      "Interface en ligne datée",
      "Tarifs variables selon la caisse régionale",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.caisse-epargne.fr/particuliers/epargne/pea/",
      "https://www.francetransactions.com/bourse/pea/pea-caisse-epargne.html",
    ],
    managedOption: null,
  },

  // ── Banque Populaire ──────────────────────────────────────────────────────
  {
    id: "banque-populaire",
    name: "Banque Populaire",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005, min: 7 },
    feeShortLabel: "0,50 % (min 7 €)",
    effectiveMinOrder: 100,
    website: "https://www.banquepopulaire.fr",
    peaUrl: "https://www.banquepopulaire.fr/particuliers/epargne/pea/",
    tariffUrl: "https://www.banquepopulaire.fr/particuliers/epargne/bourse/tarifs/",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.25, max: 0.25, unit: "%", detail: "0,25 %/an droits de garde sur encours titres" },
      orderEuronext: { min: 7, max: 7, unit: "EUR", detail: "0,50 % par ordre en ligne, minimum 7 €" },
      orderOtherEU: { min: 0.60, max: 0.60, unit: "%", detail: "0,60 % min 18 €" },
      inactivity: FREE,
      transferOut: { min: 15, max: 50, unit: "EUR", detail: "15 € à 50 € par ligne" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 3000,
      etfCount: 300,
      freeSavingsPlan: false,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Réseau d'agences (groupe BPCE, même groupe que Caisse d'Épargne)",
      "PEA Jeune et PEA-PME disponibles",
      "Accompagnement personnalisé en agence",
    ],
    cons: [
      "Droits de garde annuels (0,25 %)",
      "Frais de courtage élevés (0,50 % min 7 €)",
      "Offre ETF limitée",
      "Beaucoup plus cher que les courtiers en ligne",
      "Tarifs variables selon la banque régionale",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.banquepopulaire.fr/particuliers/epargne/pea/",
      "https://www.francetransactions.com/bourse/pea/pea-banque-populaire.html",
    ],
    managedOption: null,
  },

  // ── Goodvest (gestion pilotée ISR) ────────────────────────────────────────
  {
    id: "goodvest",
    name: "Goodvest",
    type: "gestion_pilotee",
    feeModel: { type: "free" },
    feeShortLabel: "Gestion pilotée 1,60 %/an",
    effectiveMinOrder: 0,
    website: "https://www.goodvest.fr",
    peaUrl: "https://www.goodvest.fr/pea",
    tariffUrl: "https://www.goodvest.fr/tarifs",
    country: "France",
    regulator: "AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: FREE,
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: FREE,
      managementFee: { min: 1.60, max: 1.90, unit: "%", detail: "1,60 % à 1,90 %/an tout compris (gestion + frais ETF)" },
      currencyFee: null,
    },
    features: {
      stockCount: null,
      etfCount: null,
      freeSavingsPlan: true,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: true,
      minOrderAmount: 300,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Investissement 100 % ISR — PEA aligné sur l'Accord de Paris",
      "Gestion pilotée par des experts (portefeuille ETF durable)",
      "Pas de frais cachés, tout compris",
      "Label B Corp et engagement environnemental",
      "Transfert entrant gratuit",
    ],
    cons: [
      "Pas de gestion libre (choix de titres limité)",
      "Frais plus élevés que la gestion libre (1,60-1,90 %/an)",
      "Univers d'investissement restreint (ISR uniquement)",
      "Pas de PEA Jeune ni PEA-PME",
      "Offre récente, moins de recul que Yomoni",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.goodvest.fr/pea",
      "https://www.goodvest.fr/tarifs",
      "https://avenuedesinvestisseurs.fr/avis-goodvest-investissement-responsable/",
    ],
    managedOption: null,
  },

  // ── Nalo (gestion pilotée / gestion sous mandat) ──────────────────────────
  {
    id: "nalo",
    name: "Nalo",
    type: "gestion_pilotee",
    feeModel: { type: "free" },
    feeShortLabel: "Gestion pilotée 1,65 %/an",
    effectiveMinOrder: 0,
    website: "https://www.nalo.fr",
    peaUrl: "https://www.nalo.fr/pea",
    tariffUrl: "https://www.nalo.fr/tarifs",
    country: "France",
    regulator: "AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: FREE,
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: FREE,
      managementFee: { min: 1.55, max: 1.65, unit: "%", detail: "1,55 % à 1,65 %/an tout compris (mandat + frais ETF)" },
      currencyFee: null,
    },
    features: {
      stockCount: null,
      etfCount: null,
      freeSavingsPlan: true,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: false,
      peaPme: false,
      transferIn: true,
      minOrderAmount: 1000,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Gestion sous mandat personnalisée par objectif de vie",
      "Portefeuille multi-projets (épargne, retraite, immobilier…)",
      "Algorithme d'allocation sécurisée progressive",
      "Frais transparents et tout compris",
      "Transfert entrant gratuit",
    ],
    cons: [
      "Pas de gestion libre",
      "Frais annuels (1,55-1,65 %) supérieurs à la gestion libre",
      "PEA lancé plus récemment, moins de recul",
      "Pas de PEA Jeune ni PEA-PME",
      "Minimum 1 000 € pour ouvrir",
    ],
    promotions: [],
    lastChecked: "2026-03-04",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.nalo.fr/pea",
      "https://www.nalo.fr/tarifs",
      "https://avenuedesinvestisseurs.fr/avis-nalo-gestion-pilotee/",
    ],
    managedOption: null,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Retourne la liste triée par coût de courtage croissant (pour un ordre Euronext donné). */
export function sortByOrderCost(amount: number): PeaBroker[] {
  return [...PEA_BROKERS].sort((a, b) => {
    const costA = computeOrderCost(a, amount);
    const costB = computeOrderCost(b, amount);
    return costA - costB;
  });
}

/** Estime le coût d'un ordre Euronext pour un montant donné. */
export function computeOrderCost(broker: PeaBroker, amount: number): number {
  const fee = broker.fees.orderEuronext;
  if (fee.unit === "%") return amount * (fee.min / 100);
  return fee.min;
}

/** Labels affichables pour les types de courtier. */
export const BROKER_TYPE_LABELS: Record<BrokerType, string> = {
  courtier: "Courtier en ligne",
  banque_en_ligne: "Banque en ligne",
  neocourtier: "Néo-courtier",
  gestion_pilotee: "Gestion pilotée",
  banque_traditionnelle: "Banque traditionnelle",
};
