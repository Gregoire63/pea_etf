import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MarketState } from "@/lib/market-state";
import { fmtSignedRate } from "@/lib/pea-format";

/** Tous les chiffres viennent de scripts/backtest-regles-achat.mjs, lancé le 29/12/2026. */
const MARKETS = ["Monde", "S&P 500", "CAC 40", "Nikkei"];

interface Rule {
  rule: string;
  /** Un résultat par marché, dans l'ordre de MARKETS */
  results: number[];
}

/** Attendre pendant le mois : écart moyen avec l'achat du premier jour de Bourse du mois */
const WITHIN_MONTH: Record<MarketState["mode"], Rule[]> = {
  haussier: [
    { rule: "4 achats, un par semaine", results: [-0.0033, -0.003, 0.0002, 0.0004] },
    { rule: "Ordre 2 % sous le cours", results: [-0.003, -0.0034, 0.0017, -0.0022] },
    { rule: "Attendre la fin du mois", results: [-0.0063, -0.0067, -0.0013, -0.0041] },
  ],
  baissier: [
    { rule: "4 achats, un par semaine", results: [0.0002, 0.0017, 0.0039, 0.0018] },
    { rule: "Ordre 2 % sous le cours", results: [-0.0021, 0.0013, -0.0001, -0.0027] },
    { rule: "Attendre la fin du mois", results: [-0.0134, -0.0035, -0.0004, -0.0001] },
  ],
};

/** Attendre plus longtemps : résultat médian sur 10 ou 15 ans face à l'achat immédiat */
const LONG_WAITS: Rule[] = [
  { rule: "Attendre une baisse de 5 %", results: [-0.001, -0.005, 0.004, -0.005] },
  { rule: "Attendre une baisse de 10 %", results: [-0.032, -0.075, -0.018, -0.001] },
  { rule: "Attendre une baisse de 20 %", results: [-0.088, -0.251, -0.004, -0.031] },
  { rule: "Garder la moitié pour les baisses de 10 %", results: [-0.016, -0.037, -0.009, -0.001] },
  { rule: "N'acheter qu'en marché haussier", results: [-0.007, 0.001, 0.009, -0.001] },
  { rule: "Tout vendre en marché baissier", results: [-0.446, -0.338, -0.318, -0.186] },
];

export function MarketTiming({ market }: { market: MarketState | null }) {
  const mode = market?.mode ?? "haussier";

  return (
    <Card className="py-0 max-sm:py-0">
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-2 px-6 font-semibold max-sm:px-4">
          Pourquoi ne pas attendre ? Les chiffres
          <ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" />
        </summary>
        <CardContent className="space-y-6 pb-6">
          <section className="space-y-3">
            <h3 className="text-sm font-medium">Attendre dans le mois, en marché {mode}</h3>
            <RuleTable rules={WITHIN_MONTH[mode]} />
            <p className="text-sm">
              {mode === "haussier"
                ? "Attendre a coûté sur le MSCI World et le S&P 500, et n'a rien rapporté de net sur les deux autres."
                : "Tous ces écarts sont dans la marge d'erreur : aucune façon d'attendre ne se détache."}
            </p>
          </section>
          <section className="space-y-3">
            <h3 className="text-sm font-medium">Attendre plus longtemps : effet sur le capital final</h3>
            <RuleTable rules={LONG_WAITS} />
            <p className="text-sm">
              Aucune règle ne fait mieux partout. Les gains tiennent en moins de 1 %, les pertes vont
              bien au-delà.
            </p>
          </section>
          <p className="text-sm">
            Le mode du marché prédit mal la suite. Depuis 1950, le S&amp;P 500 a monté sur les 12
            mois suivants dans 72 % des cas en marché haussier, et dans 64 % des cas en marché
            baissier.
          </p>
          <p className="text-sm">
            Le jour du mois compte peu lui aussi. Sur un ETF MSCI World acheté chaque mois de 2009 à
            2026, le meilleur jour a rapporté 0,75 % de plus que le pire, sur toute la période.
          </p>
          <p className="text-xs text-muted-foreground">
            Marché haussier : cours au-dessus de sa moyenne sur 200 jours. L&apos;ordre 2 % sous le
            cours devient un achat en fin de mois s&apos;il n&apos;est pas exécuté. Capital final :
            résultat médian sur toutes les périodes de 15 ans disponibles (10 ans pour Monde, depuis
            2010), frais de 0,5 % compris. CAC 40 et Nikkei hors dividendes, ce qui avantage
            l&apos;attente. Les performances passées ne préjugent pas des performances futures.
          </p>
        </CardContent>
      </details>
    </Card>
  );
}

function RuleTable({ rules }: { rules: Rule[] }) {
  return (
    <Table className="max-sm:text-xs max-sm:[&_td]:px-1 max-sm:[&_th]:px-1">
      <TableHeader>
        <TableRow>
          <TableHead>Règle</TableHead>
          {MARKETS.map((m) => (
            <TableHead key={m} className="text-right">
              {m}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {rules.map(({ rule, results }) => (
          <TableRow key={rule}>
            <TableCell className="whitespace-normal">{rule}</TableCell>
            {results.map((r, i) => (
              <TableCell key={MARKETS[i]} className="text-right">
                {fmtSignedRate(r)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
