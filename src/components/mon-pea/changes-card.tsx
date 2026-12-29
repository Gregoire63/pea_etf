import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fmtDay, fmtPrice, fmtQuantity, shortName } from "@/lib/pea-format";
import { diffSnapshots, type PeaSnapshot } from "@/lib/pea-holdings";

/** Achats et ventes déduits des deux derniers exports. */
export function ChangesCard({ before, after }: { before: PeaSnapshot; after: PeaSnapshot }) {
  const changes = diffSnapshots(before, after);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Depuis l&apos;export du {fmtDay(before.date)}</CardTitle>
      </CardHeader>
      <CardContent>
        {changes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun achat ni aucune vente.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {changes.map((c) => (
              <li key={c.isin} className="flex flex-wrap justify-between gap-x-4">
                <span title={c.name}>{shortName(c.name)}</span>
                <span className="text-muted-foreground">
                  {c.quantity > 0 ? "Achat" : "Vente"} de {fmtQuantity(Math.abs(c.quantity))} parts
                  {c.unitPrice !== null && `, environ ${fmtPrice(c.unitPrice)} l'une`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
