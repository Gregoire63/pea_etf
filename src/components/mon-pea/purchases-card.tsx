import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { fmtDay, fmtPrice, fmtShares, titleName } from "@/lib/pea-format";
import { purchaseTotal, type PlannedPurchase } from "@/lib/pea-plan";

/** Achats notés dans l'app, du plus récent au plus ancien. */
export function PurchasesCard({ purchases }: { purchases: PlannedPurchase[] }) {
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
            {purchases.toReversed().map((p) => (
              <li key={`${p.date}${p.isin}`} className="flex justify-between gap-4 py-3">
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
        </CardContent>
      </details>
    </Card>
  );
}
