import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDay, fmtPrice, fmtShares, titleName } from "@/lib/pea-format";
import { purchaseTotal, type PlannedPurchase } from "@/lib/pea-plan";

/** Achats notés dans l'app, du plus récent au plus ancien. */
export function PurchasesCard({
  purchases,
  onUndo,
}: {
  purchases: PlannedPurchase[];
  /** Retire le dernier achat noté */
  onUndo?: () => void;
}) {
  if (purchases.length === 0) return null;

  return (
    <Card className="py-0 max-sm:py-0">
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-2 px-6 font-semibold max-sm:px-4">
          Mes achats
          <ChevronDown aria-hidden className="size-4 shrink-0 group-open:rotate-180" />
        </summary>
        <CardContent className="pb-4">
          <ul className="divide-y text-sm">
            {purchases.toReversed().map((p, i) => (
              <li key={i} className="flex justify-between gap-4 py-3">
                <span>
                  <span className="block font-medium">{titleName(p)}</span>
                  <span className="text-muted-foreground">
                    {fmtDay(p.date)}, {fmtShares(p.quantity)} à {fmtPrice(p.price)}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{fmtPrice(purchaseTotal([p]))}</span>
              </li>
            ))}
          </ul>
          {onUndo && (
            <Button variant="outline" className="h-11 sm:h-9" onClick={onUndo}>
              Annuler le dernier achat
            </Button>
          )}
        </CardContent>
      </details>
    </Card>
  );
}
