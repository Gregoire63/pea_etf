import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PeaPosition } from "@/lib/boursobank-export";
import {
  fmtAmount,
  fmtPrice,
  fmtQuantity,
  fmtSignedAmount,
  fmtSignedRate,
  gainColor,
  shortName,
} from "@/lib/pea-format";
import { positionCost } from "@/lib/pea-holdings";

interface Props {
  positions: PeaPosition[];
  selectedIsin: string;
  onSelect: (isin: string) => void;
}

export function PositionsTable({ positions, selectedIsin, onSelect }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Positions</CardTitle>
        <p className="text-sm text-muted-foreground">
          Choisissez un titre pour voir son cours face à votre prix de revient.
        </p>
      </CardHeader>
      <CardContent className="max-sm:px-3">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Titre</TableHead>
              <TableHead className="text-right">Valeur</TableHead>
              <TableHead className="text-right">Plus-value</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Parts</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Prix de revient</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Cours</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {positions.map((p) => (
              <TableRow key={p.isin} data-state={p.isin === selectedIsin ? "selected" : undefined}>
                <TableCell className="whitespace-normal">
                  <button
                    type="button"
                    aria-pressed={p.isin === selectedIsin}
                    onClick={() => onSelect(p.isin)}
                    title={p.name}
                    className="min-h-9 cursor-pointer text-left font-medium underline-offset-4 hover:underline"
                  >
                    {shortName(p.name)}
                  </button>
                </TableCell>
                <TableCell className="text-right">{fmtAmount(p.amount)}</TableCell>
                <TableCell className={`text-right ${gainColor(p.gain)}`}>
                  {fmtSignedAmount(p.gain)}
                  <div className="text-xs">{fmtSignedRate(p.gain / positionCost(p))}</div>
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {fmtQuantity(p.quantity)}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {fmtPrice(p.buyingPrice)}
                </TableCell>
                <TableCell className="hidden text-right sm:table-cell">
                  {fmtPrice(p.lastPrice)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
