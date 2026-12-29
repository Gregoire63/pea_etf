"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtShares } from "@/lib/pea-format";

interface Purchase {
  ticker: string;
  isin: string;
  quantity: number;
}

/** Mode d'emploi pour passer les ordres dans BoursoBank. L'app n'en passe aucun elle-même. */
export function OrderSteps({ purchases }: { purchases: Purchase[] }) {
  return (
    <details className="group rounded-lg border text-sm">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-2 px-4 font-medium">
        Comment passer {purchases.length > 1 ? "ces ordres" : "cet ordre"} dans BoursoBank
        <ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" />
      </summary>
      <ol className="list-decimal space-y-3 px-4 pb-4 pl-9">
        <li>Vérifiez que l&apos;argent est arrivé sur le compte espèces du PEA.</li>
        <li>
          Cherchez l&apos;ETF par son code ISIN, puis choisissez l&apos;achat sur votre PEA.
          <ul className="mt-2 space-y-2">
            {purchases.map((p) => (
              <li key={p.isin} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {fmtShares(p.quantity)} de {p.ticker}
                </span>
                <CopyIsin isin={p.isin} />
              </li>
            ))}
          </ul>
        </li>
        <li>
          Type d&apos;ordre : <strong>à cours limité</strong>. Comme limite, mettez le prix de vente
          affiché à cet instant : vous ne paierez jamais plus.
        </li>
        <li>
          Validité : le jour même. Passez l&apos;ordre du lundi au vendredi, entre
          9&nbsp;h et 17&nbsp;h&nbsp;30.
          S&apos;il n&apos;est pas exécuté le soir, il s&apos;annule : repassez-le le lendemain au
          nouveau prix.
        </li>
        <li>
          Une fois l&apos;ordre exécuté, revenez ici et appuyez sur « J&apos;ai passé{" "}
          {purchases.length > 1 ? "ces ordres" : "cet ordre"} ».
        </li>
      </ol>
      <p className="px-4 pb-4 text-xs text-muted-foreground">
        Les intitulés peuvent varier selon la version de BoursoBank. L&apos;AMF présente
        l&apos;ordre à cours limité comme{" "}
        <a
          href="https://www.amf-france.org/fr/espace-epargnants/comprendre-les-marches-financiers/les-ordres-de-bourse/choisir-et-passer-un-ordre-de-bourse-ce-quil-faut-savoir"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4"
        >
          le plus sécurisé
        </a>
        .
      </p>
    </details>
  );
}

function CopyIsin({ isin }: { isin: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      className="h-11 font-mono sm:h-9"
      aria-label={`Copier le code ISIN ${isin}`}
      onClick={() => {
        navigator.clipboard.writeText(isin).then(
          () => setCopied(true),
          () => setCopied(false), // copie refusée : le code reste lisible sur le bouton
        );
      }}
    >
      {isin}
      {copied ? <Check /> : <Copy />}
    </Button>
  );
}
