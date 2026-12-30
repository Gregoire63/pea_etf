/**
 * Données comparatives des courtiers PEA en France.
 *
 * Ce fichier centralise les informations sur chaque courtier :
 * frais, fonctionnalités, avantages, inconvénients et sources.
 *
 * Chaque champ porte une date de dernière vérification (`lastChecked`)
 * pour faciliter la maintenance et la mise à jour dynamique.
 *
 * Sources : pages et brochures tarifaires officielles des courtiers. Les tarifs
 * sont ceux d'un PEA, où un ordre en ligne coûte au plus 0,50 % de son montant
 * et un transfert au plus 15 € par ligne et 150 € au total (décret n° 2020-95).
 * Les banques à caisses régionales sont vérifiées sur quelques brochures locales.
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
  | {
      type: "percentage";
      rate: number;
      min?: number;
      max?: number;
      /** Taux des ordres jusqu'à upTo, appliqué à tout l'ordre ; rate au-delà (ex: Société Générale) */
      bands?: Array<{ upTo: number; rate: number }>;
      /** Plafond en part de l'ordre (0.005 = 0,50 %, plafond appliqué dans un PEA) */
      capRate?: number;
    }
  /** Paliers : si montant ≤ upTo → fee fixe ; au-delà du dernier palier → aboveRate % */
  | {
      type: "tiered";
      tiers: Array<{ upTo: number; fee: number }>;
      aboveRate?: number;
      /** Plafond en part de l'ordre (0.005 = 0,50 %, plafond appliqué dans un PEA) */
      capRate?: number;
    }
  /** Premier ordre du mois gratuit jusqu'à upTo €, sinon afterFirst s'applique (ex: Fortuneo) */
  | { type: "first_free_monthly"; upTo?: number; afterFirst: FeeModel };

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
  /** Date de vérification de l'offre, quand elle est plus ancienne que celle du courtier (ISO 8601) */
  lastChecked?: string;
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
    tariffUrl: "https://traderepublic.com/fr-fr?openModal=pricing-scheme",
    country: "Allemagne",
    regulator: "BaFin / AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 1, max: 1, unit: "EUR", detail: "1 € par ordre (2 € avec l'option Direct Price), 0 € via plan programmé" },
      orderOtherEU: { min: 1, max: 1, unit: "EUR", detail: "1 € fixe" },
      inactivity: FREE,
      transferOut: { min: 0, max: 15, unit: "EUR", detail: "Montant non publié, plafond légal de 15 € par ligne et 150 € au total" },
      managementFee: null,
      currencyFee: null,
    },
    features: {
      stockCount: 11400,
      etfCount: 2000,
      freeSavingsPlan: true,
      fractionalShares: false,
      cashInterestRate: null,
      peaJeune: true,
      peaPme: false,
      transferIn: true,
      minOrderAmount: 1,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "1 € par ordre, plans programmés gratuits",
      "Interface mobile épurée et intuitive",
      "Très large choix de titres (11 400+)",
      "Pas de frais de garde ni d'inactivité",
      "Plans d'investissement automatiques sans frais",
    ],
    cons: [
      "Pas encore de fractions d'actions sur PEA (prévu courant 2026)",
      "Outils d'analyse limités",
      "Pas de PEA-PME",
      "Espèces PEA non rémunérées",
      "Service client parfois lent",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://traderepublic.com/fr-fr/pea",
      "https://traderepublic.com/fr-fr?openModal=pricing-scheme",
      "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000043790337",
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
      "Transfert entrant PEA pas encore disponible",
      "Offre ETF plus limitée que la concurrence (280 ETF)",
      "Pas de fractions d'actions",
      "Pas de plans d'investissement programmés",
      "PEA lancé récemment, peu de recul",
      "Frais de change de 0.50 % sur devises non-EUR",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.xtb.com/fr/pea",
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
    tariffUrl: "https://www.interactivebrokers.ie/fr/pricing/commissions-stocks-europe.php",
    country: "États-Unis / Irlande",
    regulator: "CBI / SEC / AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 1.25, max: 29, unit: "EUR", detail: "Tarif dégressif : 0,05 % par ordre, min 1,25 €, max 29 €. Tarif fixe : 0,05 %, min 3 €" },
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
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.interactivebrokers.ie/fr/accounts/plan-depargne-en-action-accounts.php",
      "https://www.interactivebrokers.ie/fr/pricing/commissions-stocks-europe.php",
    ],
    managedOption: null,
  },

  // ── Fortuneo ────────────────────────────────────────────────────────────
  {
    id: "fortuneo",
    name: "Fortuneo",
    feeModel: { type: "first_free_monthly", upTo: 500, afterFirst: { type: "percentage", rate: 0.0035 } },
    feeShortLabel: "1er ordre/mois gratuit (≤ 500 €), sinon 0,35 %",
    effectiveMinOrder: 50,
    type: "banque_en_ligne",
    website: "https://www.fortuneo.fr",
    peaUrl: "https://www.fortuneo.fr/bourse",
    tariffUrl: "https://www.fortuneo.fr/files/tarifs_fortuneo.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0, max: 0.35, unit: "%", detail: "Starter : 1er ordre du mois gratuit jusqu'à 500 €, sinon 0,35 %. Progress : 4,90 € jusqu'à 3 000 €, puis 0,15 %. Trader Pro : 9,50 € jusqu'à 10 000 €, puis 0,10 %. Plafond PEA 0,50 %" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,20 % (min 20 €) + 30 € de courtier étranger, plafonné à 0,50 % dans un PEA, achat de 400 € minimum" },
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
      peaJeune: false,
      peaPme: true,
      transferIn: true,
      minOrderAmount: null,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: null,
    },
    pros: [
      "1er ordre du mois gratuit jusqu'à 500 € (offre Starter)",
      "Banque en ligne complète (compte courant + PEA)",
      "PEA-PME disponible",
      "Aucun droit de garde ni frais de tenue de compte",
      "Interface claire, bon service client",
      "Transfert entrant possible",
    ],
    cons: [
      "Frais plus élevés que XTB/Trade Republic pour ordres fréquents",
      "Hors Euronext : 0,50 % de l'ordre et achat de 400 € minimum",
      "Pas de PEA Jeune",
      "85 € de frais à la clôture du PEA (hors transfert)",
      "Pas de fractions d'actions",
      "Pas de plans programmés automatiques",
    ],
    promotions: [
      {
        description: "0 € de courtage à l'achat sur plus de 120 ETF Amundi",
        validUntil: "2026-12-31",
        conditions: "Ordres d'achat de 500 € à 100 000 €",
      },
      {
        description: "Frais de transfert remboursés jusqu'à 2 000 €",
        validUntil: null,
        conditions: "Premier transfert vers Fortuneo, encours de 5 000 € minimum",
      },
      {
        description: "100 ordres de bourse offerts",
        validUntil: null,
        conditions: "Première ouverture ou premier transfert",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.fortuneo.fr/files/tarifs_fortuneo.pdf",
      "https://www.fortuneo.fr/bourse",
      "https://www.fortuneo.fr/bourse/offres",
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
      lastChecked: "2026-03-02",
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
    tariffUrl: "https://www.boursobank.com/brochure-tarifaire/epargne-et-placements-financiers",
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
      {
        description: "Frais de transfert remboursés deux fois, jusqu'à 3 000 €",
        validUntil: null,
        conditions: "Premier transfert total vers BoursoBank, demande dans les 3 mois",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.boursorama.com/content/brochure_tarifaire/boursorama_bt.pdf",
      "https://www.boursobank.com/brochure-tarifaire/epargne-et-placements-financiers",
      "https://www.boursobank.com/bourse/boursomarkets-courtage-bourse-gratuit",
      "https://www.boursobank.com/bourse/pea-jeune",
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
      lastChecked: "2026-03-03",
    },
  },

  // ── Bourse Direct ───────────────────────────────────────────────────────
  {
    id: "bourse-direct",
    name: "Bourse Direct",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 0.99 }, { upTo: 1000, fee: 1.90 }, { upTo: 2000, fee: 2.90 }, { upTo: 4400, fee: 3.80 }], aboveRate: 0.0009, capRate: 0.005 },
    feeShortLabel: "0,99 € (≤ 500 €)",
    effectiveMinOrder: 80,
    type: "courtier",
    website: "https://www.boursedirect.fr",
    peaUrl: "https://www.boursedirect.fr/fr/bourse/tarifs",
    tariffUrl: "https://www.boursedirect.fr/fr/bourse/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0.99, max: 3.80, unit: "EUR", detail: "0,99 € jusqu'à 500 €, 1,90 € jusqu'à 1 000 €, 2,90 € jusqu'à 2 000 €, 3,80 € jusqu'à 4 400 €, 0,09 % au-delà. Plafond PEA 0,50 %" },
      orderOtherEU: { min: 0.15, max: 0.50, unit: "%", detail: "0,15 % min 15 € (Londres, Xetra), 0,20 % min 18 € (Espagne, Suisse, Portugal), plafonné à 0,50 % dans un PEA" },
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
      minOrderAmount: 80,
      mobileApp: true,
      webPlatform: true,
      advancedTools: true,
      etfPartnerships: "Investissement programmé à 0 € sur une sélection de 29 ETF (Amundi, BNP Paribas, iShares…)",
    },
    pros: [
      "Frais parmi les plus bas des courtiers historiques français",
      "Investissement programmé à 0 € sur une sélection de 29 ETF",
      "PEA Jeune, PEA-PME disponibles",
      "Courtier français historique, fiable",
      "Transfert entrant possible avec remboursement frais",
    ],
    cons: [
      "Interface vieillissante",
      "Application mobile basique",
      "Achat de 80 € minimum dans un PEA (hors investissement programmé)",
      "Hors Euronext : jusqu'à 0,50 % de l'ordre",
      "Pas de fractions d'actions",
    ],
    promotions: [
      {
        description: "Jusqu'à 300 € de frais de courtage offerts à l'ouverture ou au transfert",
        validUntil: "2027-01-04",
        conditions: "Nouveaux clients, code 30ANS, versement ou valorisation de 100 € minimum",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.boursedirect.fr/pdf/tarifs_bd.pdf",
      "https://www.boursedirect.fr/fr/bourse/tarifs",
      "https://www.boursedirect.fr/fr/investissements-programmes",
      "https://www.boursedirect.fr/fr/bourse/pea-jeunes",
    ],
    managedOption: null,
  },

  // ── Saxo Banque ─────────────────────────────────────────────────────────
  {
    id: "saxo-banque",
    name: "Saxo Banque",
    feeModel: { type: "percentage", rate: 0.0008, min: 2, capRate: 0.005 },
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
      orderEuronext: { min: 2, max: 2, unit: "EUR", detail: "0,08 % par ordre, min 2 €, plafonné à 0,50 % dans un PEA" },
      orderOtherEU: { min: 2, max: 2, unit: "EUR", detail: "0,08 % par ordre, min 2 €, plafonné à 0,50 % dans un PEA" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      etfPartnerships: "Plus de 200 ETF sans frais à l'achat, dont une sélection Amundi (sous conditions)",
    },
    pros: [
      "Frais compétitifs (0.08 %, min 2 €)",
      "Plus de 200 ETF sans frais à l'achat (sous conditions)",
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
        description: "0 € de courtage sur 70 actions européennes sélectionnées",
        validUntil: "2027-12-31",
        conditions: "PEA ouvert ou transféré depuis le 1er octobre 2026",
      },
      {
        description: "Frais de transfert entrant remboursés jusqu'à 150 €",
        validUntil: "2027-12-31",
        conditions: "Transfert d'un PEA vers Saxo Banque",
      },
      {
        description: "50 € offerts pour un transfert de PEA",
        validUntil: "2026-12-31",
        conditions: "Transfert demandé entre le 2 novembre et le 31 décembre 2026",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.home.saxo/fr-fr/accounts/pea",
      "https://www.home.saxo/fr-fr/accounts/pea/terms-and-conditions",
      "https://www.home.saxo/fr-fr/rates-and-conditions/etf/commissions",
      "https://www.help.saxo/hc/fr-fr/articles/360001278346",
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
      minOrderAmount: 5000,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Gestion 100 % pilotée — aucune action à faire",
      "Portefeuille ETF diversifié optimisé par des experts",
      "Frais tout compris (1.60 %/an) sans surprise",
      "Performance annualisée de 7,2 % sur 5 ans, annoncée par Yomoni",
      "Transfert entrant possible",
    ],
    cons: [
      "Pas de gestion libre (pas de choix de titres)",
      "Frais plus élevés que la gestion libre (1.60 %/an)",
      "Minimum 5 000 € pour ouvrir",
      "Pas de PEA Jeune ni PEA-PME",
      "Univers d'investissement limité aux ETF choisis par Yomoni",
    ],
    promotions: [
      {
        description: "Frais de transfert remboursés jusqu'à 150 €",
        validUntil: "2026-12-31",
        conditions: "Code TRANSFERTPEA2, transfert total d'un PEA d'au moins 5 000 €",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.yomoni.fr/investir/plan-epargne-actions-pea",
      "https://www.yomoni.fr/tarifs",
    ],
    managedOption: null,
  },

  // ── Ramify ──────────────────────────────────────────────────────────────
  {
    id: "ramify",
    name: "Ramify",
    feeModel: { type: "free" },
    feeShortLabel: "Gestion conseillée 1 à 1,40 %/an",
    effectiveMinOrder: 0,
    type: "gestion_pilotee",
    website: "https://www.ramify.fr",
    peaUrl: "https://www.ramify.fr/produits/pea",
    tariffUrl: "https://www.ramify.fr/a-propos/tarifs",
    country: "France",
    regulator: "AMF",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: FREE,
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: FREE,
      managementFee: { min: 1.00, max: 1.40, unit: "%", detail: "1,40 %/an sous 100 000 €, 1,20 % dès 100 000 €, 1 % dès 1 M€" },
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
      minOrderAmount: 5000,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Gestion conseillée par des experts (portefeuille ETF)",
      "Frais dégressifs : de 1,40 % à 1 %/an",
      "Ouverture et transfert dès 5 000 €",
      "Absence de frais cachés (entrée, sortie, arbitrage)",
    ],
    cons: [
      "Minimum 5 000 € pour ouvrir",
      "Pas de gestion libre",
      "Pas de PEA Jeune ni PEA-PME",
      "Offre récente, peu de recul",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.ramify.fr/produits/pea",
      "https://www.ramify.fr/a-propos/tarifs",
    ],
    managedOption: null,
  },

  // ── EasyBourse ──────────────────────────────────────────────────────────
  {
    id: "easybourse",
    name: "EasyBourse",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 2 }], aboveRate: 0.0045, capRate: 0.005 },
    feeShortLabel: "2 € (≤ 500 €) ou 0,45 %",
    effectiveMinOrder: 50,
    type: "courtier",
    website: "https://www.easybourse.com",
    peaUrl: "https://www.easybourse.com",
    tariffUrl: "https://documents.easybourse.com/formulaires_clients/brochure-tarifaire-bourse_01062026.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 2, max: 10, unit: "EUR", detail: "Découverte, Premium et Start : 2 € jusqu'à 500 €, 0,45 % au-delà. Expert : 9 € jusqu'à 5 000 €, puis 0,20 %. Intense : 10 € jusqu'à 10 000 €, puis 0,10 %. Plafond PEA 0,50 %" },
      orderOtherEU: { min: 0.20, max: 0.50, unit: "%", detail: "Variable selon place" },
      inactivity: { min: 0, max: 5, unit: "EUR", detail: "Par mois sans ordre : 0 € (EasyStart, 18-30 ans), 3 € (Découverte et Premium), 5 € (Expert)" },
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      minOrderAmount: 50,
      mobileApp: true,
      webPlatform: true,
      advancedTools: false,
      etfPartnerships: null,
    },
    pros: [
      "Marque de La Banque Postale depuis le 1er octobre 2026",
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
        description: "Jusqu'à 50 ordres d'achat remboursés, dans la limite de 500 €",
        validUntil: "2026-12-31",
        conditions: "Code EASYBOURSE26, ordres d'au moins 300 €, limite de 250 € en offre Découverte, Premium ou Start",
      },
      {
        description: "Frais de transfert remboursés deux fois, jusqu'à 2 000 €",
        validUntil: "2026-12-31",
        conditions: "Code EASYBOURSE26, transfert de plus de 3 000 €",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://documents.easybourse.com/formulaires_clients/brochure-tarifaire-bourse_01062026.pdf",
      "https://offrepromobourse.easybourse.com/",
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
      lastChecked: "2026-03-02",
    },
  },

  // ── Hello Bank! (BNP Paribas en ligne) ────────────────────────────────────
  {
    id: "hello-bank",
    name: "Hello Bank!",
    type: "banque_en_ligne",
    feeModel: { type: "tiered", tiers: [{ upTo: 500, fee: 1.75 }, { upTo: 1200, fee: 3.50 }, { upTo: 3000, fee: 8 }], aboveRate: 0.0048, capRate: 0.005 },
    feeShortLabel: "1,75 € (≤ 500 €)",
    effectiveMinOrder: 50,
    website: "https://www.hellobank.fr",
    peaUrl: "https://www.hellobank.fr/fr/offre/bourse/plan-epargne-actions/",
    tariffUrl: "https://www.hellobank.fr/rsc/contrib/pdf/tarifs-hellobank.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.10, max: 0.40, unit: "%", detail: "0,40 %/an jusqu'à 50 000 €, 0,20 % jusqu'à 150 000 €, 0,10 % au-delà (offre Start). Gratuit avec l'offre Active et sur les titres BNP Paribas" },
      orderEuronext: { min: 1.75, max: 8, unit: "EUR", detail: "Start : 1,75 € jusqu'à 500 €, 3,50 € jusqu'à 1 200 €, 8 € jusqu'à 3 000 €, 0,48 % au-delà. Active : 13 € jusqu'à 8 000 €, puis 0,20 %. Plafond PEA 0,50 %" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % de l'ordre dans un PEA (Europe)" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      "Frais compétitifs pour une banque (1,75 € jusqu'à 500 €)",
      "PEA Jeune et PEA-PME disponibles",
      "Pas de frais d'inactivité",
      "Transfert entrant possible",
    ],
    cons: [
      "Droits de garde annuels avec l'offre Start (0,40 % jusqu'à 50 000 €)",
      "Moins compétitif que les néo-courtiers (Trade Republic, XTB)",
      "Offre ETF plus limitée que les courtiers spécialisés",
      "Pas de fractions d'actions",
      "Pas de plans d'investissement programmés gratuits",
    ],
    promotions: [
      {
        description: "Frais de transfert du PEA remboursés jusqu'à 150 €",
        validUntil: null,
        conditions: "PEA de 3 000 € minimum",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.hellobank.fr/rsc/contrib/pdf/tarifs-hellobank.pdf",
      "https://www.hellobank.fr/fr/offre/bourse/offres-et-tarifications/",
      "https://www.hellobank.fr/fr/offre/bourse/plan-epargne-actions/",
    ],
    managedOption: null,
  },

  // ── Monabanq (Crédit Mutuel Alliance Fédérale) ────────────────────────────
  {
    id: "monabanq",
    name: "Monabanq",
    type: "banque_en_ligne",
    feeModel: { type: "percentage", rate: 0.0025, min: 9.90, capRate: 0.005 },
    feeShortLabel: "0,25 % (min 9,90 €, plafond 0,50 %)",
    effectiveMinOrder: 100,
    website: "https://www.monabanq.com",
    peaUrl: "https://www.monabanq.com/fr/produits-bancaires/pea/en-resume.html",
    tariffUrl: "https://www.monabanq.com/fr/pdf/tarifications/monabanq_tarification.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: FREE,
      orderEuronext: { min: 0.25, max: 0.50, unit: "%", detail: "0,25 % min 9,90 €, plafonné à 0,50 % de l'ordre dans un PEA" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,80 % min 50 €, plafonné à 0,50 % de l'ordre dans un PEA" },
      inactivity: { min: 0, max: 6, unit: "EUR", detail: "6 € par mois sans ordre exécuté (tenue de compte)" },
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      "Pas de droits de garde",
      "PEA-PME disponible",
      "Interface simple et service client réactif",
    ],
    cons: [
      "Frais de courtage au plafond légal (0,50 %) jusqu'à 1 980 €",
      "Tenue de compte de 6 €/mois sans ordre dans le mois",
      "Offre ETF limitée (~300 ETF)",
      "Pas de PEA Jeune",
      "Moins compétitif que les courtiers en ligne spécialisés",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.monabanq.com/fr/pdf/tarifications/monabanq_tarification.pdf",
      "https://www.monabanq.com/fr/produits-bancaires/pea/en-resume.html",
    ],
    managedOption: null,
  },

  // ── Crédit Agricole (Investore) ───────────────────────────────────────────
  {
    id: "credit-agricole",
    name: "Crédit Agricole",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005 },
    feeShortLabel: "0,50 %",
    effectiveMinOrder: 100,
    website: "https://www.credit-agricole.fr",
    peaUrl: "https://www.credit-agricole.fr/particulier/epargne/bourse/plan-d-epargne-en-actions.html",
    tariffUrl: "https://www.credit-agricole.fr/particulier/epargne/bourse/service-de-bourse-en-ligne-invest-store.html",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.40, max: 0.40, unit: "%", detail: "0,40 %/an + 5 € par ligne (Île-de-France, Provence Côte d'Azur). Gratuit avec Invest Store Intégral. Varie selon la Caisse Régionale" },
      orderEuronext: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % en ligne, sans minimum dans un PEA (Invest Store Initial). Invest Store Intégral : tarif réduit, 96 €/an sous 12 ordres. Varie selon la Caisse Régionale" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % de l'ordre dans un PEA" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      "Frais de courtage au plafond légal (0,50 %)",
      "Droits de garde annuels (0,40 % + 5 € par ligne)",
      "Tarifs variables selon la Caisse Régionale",
      "Interface en ligne datée",
      "Pas compétitif pour le DCA régulier",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://ca-paris.credit-agricole.fr/Reglementaire/Tarifs/2026/CADIF_tarif2026_PART/conditions_tarifaires_particuliers_caidf_04_2026.pdf",
      "https://www.credit-agricole.fr/content/dam/assetsca/cr891/commun/documents/tarifs/CAPCA_Tarifs_Part_2026_V3.pdf",
      "https://www.credit-agricole.fr/particulier/epargne/bourse/service-de-bourse-en-ligne-invest-store.html",
      "https://www.credit-agricole.fr/particulier/epargne/bourse/plan-d-epargne-en-actions.html",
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
      lastChecked: "2026-03-04",
    },
  },

  // ── BNP Paribas ───────────────────────────────────────────────────────────
  {
    id: "bnp-paribas",
    name: "BNP Paribas",
    type: "banque_traditionnelle",
    feeModel: { type: "tiered", tiers: [{ upTo: 1000, fee: 5 }, { upTo: 3000, fee: 10 }], aboveRate: 0.005, capRate: 0.005 },
    feeShortLabel: "5 € (≤ 1 000 €), plafond 0,50 %",
    effectiveMinOrder: 100,
    website: "https://mabanque.bnpparibas",
    peaUrl: "https://mabanque.bnpparibas/fr/bourse/les-comptes-dedies/plan-epargne-actions",
    tariffUrl: "https://mabanque.bnpparibas/content/dam/mabanque/rsc/contrib/pdf/conditions-et-tarifs/conditions-tarifaires-particuliers-2026.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.10, max: 0.40, unit: "%", detail: "0,40 %/an jusqu'à 50 000 €, 0,20 % jusqu'à 150 000 €, 0,10 % au-delà, + 5 € par ligne. Gratuit sur les valeurs BNP Paribas, dont plus de 100 ETF BNP Paribas Easy" },
      orderEuronext: { min: 5, max: 10, unit: "EUR", detail: "Start : 5 € jusqu'à 1 000 €, 10 € jusqu'à 3 000 €, 0,50 % au-delà. Active : 5 € jusqu'à 3 000 €, puis 0,25 %. Plafond PEA 0,50 %" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % de l'ordre dans un PEA (Europe)" },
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
      "Pas de droits de garde sur les ETF BNP Paribas Easy",
    ],
    cons: [
      "Frais de courtage élevés (0,50 % de l'ordre dès 3 000 €)",
      "Droits de garde annuels (0,40 % jusqu'à 50 000 €, + 5 € par ligne)",
      "Offre ETF limitée",
      "Interface bourse datée",
      "Pas compétitif face aux courtiers en ligne",
    ],
    promotions: [
      {
        description: "Frais de transfert du PEA remboursés jusqu'à 150 €",
        validUntil: null,
        conditions: "Premier transfert vers BNP Paribas, PEA de 5 000 € minimum",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://mabanque.bnpparibas/content/dam/mabanque/rsc/contrib/pdf/conditions-et-tarifs/conditions-tarifaires-particuliers-2026.pdf",
      "https://mabanque.bnpparibas/fr/bourse/les-comptes-dedies/plan-epargne-actions",
    ],
    managedOption: null,
  },

  // ── Société Générale ──────────────────────────────────────────────────────
  {
    id: "societe-generale",
    name: "Société Générale",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", bands: [{ upTo: 2000, rate: 0.005 }, { upTo: 8000, rate: 0.0045 }], rate: 0.0035 },
    feeShortLabel: "0,50 % (≤ 2 000 €)",
    effectiveMinOrder: 100,
    website: "https://particuliers.sg.fr",
    peaUrl: "https://particuliers.sg.fr/epargner-placer-son-argent/nos-offres/pea-plan-epargne-actions",
    tariffUrl: "https://static.sg.fr/bigfiles/pri/sg-bt-2026.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.10, max: 0.30, unit: "%", detail: "0,30 %/an jusqu'à 50 000 €, 0,20 % jusqu'à 150 000 €, 0,10 % au-delà, + 4,50 € par ligne. Gratuit de 18 à 29 ans et sur les fonds Société Générale" },
      orderEuronext: { min: 0.35, max: 0.50, unit: "%", detail: "0,50 % jusqu'à 2 000 €, 0,45 % jusqu'à 8 000 €, 0,35 % au-delà, sans minimum dans un PEA" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % de l'ordre, tous montants" },
      inactivity: { min: 0, max: 17.50, unit: "EUR", detail: "17,50 € par an sans aucun achat dans l'année (tenue de compte)" },
      transferOut: { min: 12, max: 12, unit: "EUR", detail: "12 € par ligne, max 150 €" },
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
      "Frais de courtage élevés (0,50 % jusqu'à 2 000 €)",
      "Droits de garde annuels (0,30 % + 4,50 € par ligne)",
      "Offre ETF limitée",
      "Interface bourse basique",
      "Beaucoup plus cher que les courtiers en ligne",
    ],
    promotions: [
      {
        description: "150 € de frais de courtage offerts",
        validUntil: null,
        conditions: "Ordres passés en ligne dans les 3 mois après l'ouverture du PEA",
      },
    ],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://static.sg.fr/bigfiles/pri/sg-bt-2026.pdf",
      "https://particuliers.sg.fr/epargner-placer-son-argent/nos-offres/pea-plan-epargne-actions",
    ],
    managedOption: null,
  },

  // ── LCL ────────────────────────────────────────────────────────────────────
  {
    id: "lcl",
    name: "LCL",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005 },
    feeShortLabel: "0,50 %",
    effectiveMinOrder: 100,
    website: "https://www.lcl.fr",
    peaUrl: "https://www.lcl.fr/bourse/plan-epargne-actions",
    tariffUrl: "https://www.lcl.fr/tarifs",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0, max: 0.40, unit: "%", detail: "0,40 %/an sous 20 000 €, 0,25 % jusqu'à 100 000 €, 0,20 % jusqu'à 500 000 €, gratuit au-delà, + 5 € par ligne (5 lignes max). Gratuit avec Bourse Expert" },
      orderEuronext: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % en ligne, sans minimum dans un PEA. Bourse Expert : 0,50 % jusqu'à 750 €, 0,35 % jusqu'à 7 000 €, 0,12 % au-delà (7,50 €/mois sous 2 ordres)" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % de l'ordre dans un PEA" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      "Tarifs dégressifs avec l'option Bourse Expert",
      "Transfert entrant possible",
    ],
    cons: [
      "Frais de courtage au plafond légal (0,50 %)",
      "Droits de garde annuels (0,40 % sous 20 000 €, + 5 € par ligne)",
      "Offre ETF limitée",
      "Interface bourse datée",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.lcl.fr/tarifs",
      "https://www.lcl.fr/bourse/plan-epargne-actions",
    ],
    managedOption: null,
  },

  // ── Crédit Mutuel / CIC ───────────────────────────────────────────────────
  {
    id: "credit-mutuel",
    name: "Crédit Mutuel / CIC",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005 },
    feeShortLabel: "0,50 %",
    effectiveMinOrder: 100,
    website: "https://www.creditmutuel.fr",
    peaUrl: "https://www.creditmutuel.fr/fr/particuliers/epargne/plan-d-epargne-en-actions.html",
    tariffUrl: "https://www.creditmutuel.fr/telechargements/tarifs/bourse/tarification-cmc.pdf",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.25, max: 0.25, unit: "%", detail: "0,25 %/an (convention de 0,125 % par semestre, droits de garde inclus). Minimum et maximum selon la caisse" },
      orderEuronext: { min: 0.25, max: 0.50, unit: "%", detail: "0,50 % en ligne, sans minimum dans un PEA. Ordres de plus de 2 000 € : 0,35 % dès le 11e sur 12 mois, 0,25 % dès le 21e" },
      orderOtherEU: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % de l'ordre dans un PEA" },
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 150 €" },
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
      "Courtage dégressif à partir du 11e ordre sur 12 mois",
      "PEA Jeune et PEA-PME disponibles",
      "Accompagnement en agence",
    ],
    cons: [
      "Convention de compte annuelle (0,25 %)",
      "Frais de courtage au plafond légal (0,50 %)",
      "Interface bourse moins ergonomique que les néo-courtiers",
      "Offre ETF limitée",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.creditmutuel.fr/telechargements/tarifs/bourse/tarification-cmc.pdf",
      "https://www.cic.fr/telechargements/tarifs/fiches-clarte/tarification-titres-bourse_CIC.pdf",
    ],
    managedOption: null,
  },

  // ── Caisse d'Épargne ──────────────────────────────────────────────────────
  {
    id: "caisse-epargne",
    name: "Caisse d'Épargne",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005 },
    feeShortLabel: "0,50 %",
    effectiveMinOrder: 100,
    website: "https://www.caisse-epargne.fr",
    peaUrl: "https://www.caisse-epargne.fr/epargner/plan-depargne-en-actions-pea/",
    tariffUrl: "https://www.caisse-epargne.fr/votre-banque/reglementation/tarifs/",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.25, max: 0.40, unit: "%", detail: "0,25 à 0,40 %/an + environ 5 € par ligne selon la caisse (4 caisses vérifiées). Gratuit jusqu'à 28 ans" },
      orderEuronext: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % en ligne, sans minimum dans un PEA" },
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: { min: 15, max: 15, unit: "EUR", detail: "15 € par ligne, max 110 à 150 € selon la caisse" },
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
      "Droits de garde annuels (0,25 à 0,40 % + environ 5 € par ligne)",
      "Frais de courtage au plafond légal (0,50 %)",
      "Offre ETF limitée (~300)",
      "Interface en ligne datée",
      "Tarifs variables selon la caisse régionale",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.img.caisse-epargne.fr/app/uploads/sites/12/2026/05/04093157/ceidf-reglementaire-tarif-part-2026-01-maj-2020501.pdf",
      "https://www.img.caisse-epargne.fr/app/uploads/sites/14/2026/07/31150248/tarification-particuliers-01102026.pdf",
      "https://www.img.caisse-epargne.fr/app/uploads/sites/4/2026/09/24101037/00876-ceapc-broch-tarifpart-148x210-012026-v11-rgaa-04.pdf",
      "https://www.img.caisse-epargne.fr/app/uploads/sites/11/2026/06/19101004/plaquette-tarifaire-juin-2026-cehdf-vdef.pdf",
    ],
    managedOption: null,
  },

  // ── Banque Populaire ──────────────────────────────────────────────────────
  {
    id: "banque-populaire",
    name: "Banque Populaire",
    type: "banque_traditionnelle",
    feeModel: { type: "percentage", rate: 0.005 },
    feeShortLabel: "0,50 %",
    effectiveMinOrder: 100,
    website: "https://www.banquepopulaire.fr",
    peaUrl: "https://www.banquepopulaire.fr/epargner/le-plan-depargne-en-actions-pea/",
    tariffUrl: "https://www.banquepopulaire.fr/votre-banque/reglementation/tarifs/",
    country: "France",
    regulator: "AMF / ACPR",
    fees: {
      opening: FREE,
      custody: { min: 0.30, max: 0.40, unit: "%", detail: "0,30 à 0,40 %/an + 4,35 à 5 € par ligne selon la banque, taux réduit au-delà de 50 000 € (3 banques vérifiées)" },
      orderEuronext: { min: 0.50, max: 0.50, unit: "%", detail: "0,50 % en ligne, sans minimum dans un PEA" },
      orderOtherEU: null,
      inactivity: FREE,
      transferOut: { min: 12, max: 15, unit: "EUR", detail: "12 à 15 € par ligne selon la banque, max 150 €" },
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
      "Droits de garde annuels (0,30 à 0,40 % + environ 5 € par ligne)",
      "Frais de courtage au plafond légal (0,50 %)",
      "Offre ETF limitée",
      "Beaucoup plus cher que les courtiers en ligne",
      "Tarifs variables selon la banque régionale",
    ],
    promotions: [],
    lastChecked: "2026-12-30",
    envelopes: ["pea", "cto"],
    sources: [
      "https://www.img.banquepopulaire.fr/app/uploads/sites/28/2026/10/02114805/2600894-bprp-tarifs-particuliers-2026-32p-1-octobre-v2.pdf",
      "https://www.img.banquepopulaire.fr/app/uploads/sites/22/2026/03/12145814/brochure-tarifaire-particuliers-20260401-20260311.pdf",
      "https://www.img.banquepopulaire.fr/app/uploads/sites/23/2026/05/05140433/2026-tarifs-part-web-maj-10072026vd.pdf",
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
