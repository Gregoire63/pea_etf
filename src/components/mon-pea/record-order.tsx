"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStore } from "@/hooks/use-local-store";
import { estimateTradeFee, getBrokerById } from "@/lib/brokers";
import { fmtPrice, fmtTime, fmtWeekday } from "@/lib/pea-format";
import type { Purchase } from "@/lib/pea-holdings";
import { SHOWN_ORDER_KEY } from "@/lib/pea-target";

const BROKER = getBrokerById("boursobank")!;

export interface OrderLine {
  isin: string;
  name: string;
  quantity: number;
  price: number;
  /** Sans courtage à l'achat */
  free: boolean;
}

/** Dernier ordre affiché, avec les données dont il dépend */
interface ShownOrder {
  at: string;
  budget: number;
  exportDate?: string;
  lines: OrderLine[];
}

interface Draft {
  at: string | null;
  lines: (Omit<OrderLine, "quantity" | "price"> & { quantity: string; price: string })[];
}

interface Props {
  lines: OrderLine[];
  budget: number;
  exportDate?: string;
  /** `left` : somme non dépensée. Absent tant que les cours ne sont pas chargés. */
  onRecord?: (purchases: Purchase[], left: number) => void;
  /** Présent si un cours n'a pas répondu */
  onRetry?: () => void;
}

/** Ajoute un achat aux positions, après vérification du nombre de parts et du prix payé. */
export function RecordOrder({ lines, budget, exportDate, onRecord, onRetry }: Props) {
  const { value: shown, save: saveShown } = useLocalStore<ShownOrder | null>(SHOWN_ORDER_KEY, null);
  const [draft, setDraft] = useState<Draft | null>(null);

  // Au départ vers BoursoBank, on garde l'ordre affiché : au retour, les cours auront
  // bougé et le calcul peut donner une part de plus ou de moins que l'ordre passé.
  useEffect(() => {
    if (draft) return;
    const onChange = () => {
      if (document.visibilityState !== "hidden") return;
      saveShown({ at: new Date().toISOString(), budget, exportDate, lines });
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [draft, lines, budget, exportDate, saveShown]);

  if (onRetry) {
    return (
      <div className="space-y-2 text-sm">
        <p role="alert">
          Le cours d&apos;un de vos titres n&apos;a pas répondu. Sans lui, un achat ne peut pas être
          ajouté à vos positions.
        </p>
        <Button variant="outline" className="h-11 sm:h-9" onClick={onRetry}>
          Réessayer
        </Button>
      </div>
    );
  }

  if (!draft) {
    const open = () => {
      const kept = shown?.budget === budget && shown.exportDate === exportDate ? shown : null;
      setDraft({
        at: kept?.at ?? null,
        lines: (kept?.lines ?? lines).map((l) => ({
          ...l,
          quantity: String(l.quantity),
          price: String(l.price),
        })),
      });
    };
    return (
      <div className="space-y-2">
        <Button className="h-11 w-full sm:h-9 sm:w-auto" disabled={!onRecord} onClick={open}>
          J&apos;ai passé {lines.length > 1 ? "ces ordres" : "cet ordre"}
        </Button>
        <p className="text-xs text-muted-foreground">
          À toucher après l&apos;achat chez BoursoBank : l&apos;app ajoute ces parts à vos positions,
          sans nouvel export. Elle ne passe aucun ordre.
        </p>
      </div>
    );
  }

  const purchases = draft.lines.map(({ isin, name, free, ...typed }): Purchase => {
    const quantity = Number(typed.quantity);
    const price = Number(typed.price);
    return { isin, name, quantity, price, fee: free ? 0 : estimateTradeFee(BROKER, quantity * price) };
  });
  const bought = purchases.filter((p) => p.quantity > 0);
  const valid =
    bought.length > 0 &&
    purchases.every((p) => Number.isInteger(p.quantity) && p.quantity >= 0) &&
    bought.every((p) => p.price > 0);
  const spent = bought.reduce((s, p) => s + p.quantity * p.price + p.fee, 0);

  const edit = (index: number, change: Partial<Draft["lines"][number]>) =>
    setDraft({ ...draft, lines: draft.lines.map((l, i) => (i === index ? { ...l, ...change } : l)) });

  return (
    <form
      className="space-y-4 rounded-lg border p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !onRecord) return;
        saveShown(null);
        onRecord(bought, budget - spent);
      }}
    >
      <p>
        {draft.at &&
          `Ordre affiché ${fmtWeekday(draft.at)} à ${fmtTime(draft.at)}. `}
        Vérifiez avec l&apos;avis d&apos;opéré de BoursoBank, le reçu de l&apos;achat. Mettez 0 part si
        un ordre n&apos;est pas passé.
      </p>
      {draft.lines.map((line, i) => (
        <fieldset key={line.isin} className="space-y-2">
          <legend className="font-medium">{line.name}</legend>
          <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
            <label className="space-y-1">
              <span className="text-muted-foreground">Nombre de parts</span>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                required
                value={line.quantity}
                className="h-11 text-right sm:h-9"
                onChange={(e) => edit(i, { quantity: e.target.value })}
              />
            </label>
            <label className="space-y-1">
              <span className="text-muted-foreground">Prix d&apos;une part (€)</span>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                required
                value={line.price}
                className="h-11 text-right sm:h-9"
                onChange={(e) => edit(i, { price: e.target.value })}
              />
            </label>
          </div>
        </fieldset>
      ))}
      {valid && <p className="text-muted-foreground">Total : {fmtPrice(spent)}, courtage compris.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11 sm:h-9" disabled={!valid || !onRecord}>
          Ajouter à mes positions
        </Button>
        <Button type="button" variant="outline" className="h-11 sm:h-9" onClick={() => setDraft(null)}>
          Fermer
        </Button>
      </div>
    </form>
  );
}
