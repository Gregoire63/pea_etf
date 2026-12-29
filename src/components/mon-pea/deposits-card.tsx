"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLocalStore } from "@/hooks/use-local-store";
import { PEA_PLAFOND } from "@/lib/constants";
import { fmtAmount } from "@/lib/pea-format";

/** Versements cumulés face au plafond. Saisis à la main : l'export ne les contient pas. */
export function DepositsCard() {
  const { value, save } = useLocalStore("pea_deposits", 0);
  const deposits = value ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Plafond de versements</h2>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          L&apos;export ne donne pas le total de vos versements. Recopiez-le depuis BoursoBank.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Total versé depuis l&apos;ouverture
          <Input
            type="number"
            min={0}
            value={deposits || ""}
            placeholder="0"
            className="h-9 w-32 text-right"
            onChange={(e) => save(Math.max(0, Number(e.target.value) || 0))}
          />
          €
        </label>
        {deposits > 0 && (
          <>
            <progress
              value={Math.min(deposits, PEA_PLAFOND)}
              max={PEA_PLAFOND}
              aria-label="Part du plafond utilisée"
              className="h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-[#257de0] [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-[#257de0]"
            />
            <p className="text-sm text-muted-foreground">
              {deposits < PEA_PLAFOND
                ? `Il reste ${fmtAmount(PEA_PLAFOND - deposits)} de versements possibles sur ${fmtAmount(PEA_PLAFOND)}.`
                : `Le plafond de ${fmtAmount(PEA_PLAFOND)} est atteint.`}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
