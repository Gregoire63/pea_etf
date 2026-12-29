"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalStore } from "@/hooks/use-local-store";
import { estimateTradeFee, getBrokerById } from "@/lib/brokers";
import { fmtPrice, fmtShares, fmtTime, fmtWeekday } from "@/lib/pea-format";
import { parisDay } from "@/lib/market-hours";
import type { Purchase } from "@/lib/pea-holdings";
import { isUnsettledOrder } from "@/lib/pea-plan";
import { SHOWN_ORDER_KEY } from "@/lib/pea-target";

const BROKER = getBrokerById("boursobank")!;

/** Une année tapée sur deux chiffres donne l'an 26 */
const FIRST_DAY = "2020-01-01";

export interface OrderLine {
  isin: string;
  name: string;
  quantity: number;
  price: number;
  /** Sans courtage à l'achat */
  free: boolean;
}

/** Dernier ordre affiché, avec les données dont il dépend */
export interface ShownOrder {
  at: string;
  budget: number;
  exportDate?: string;
  lines: OrderLine[];
}

interface DraftLine extends Omit<OrderLine, "quantity" | "price"> {
  quantity: string;
  price: string;
  /** Cours de l'app, pour valoriser la ligne */
  quote: number;
}

const sameOrder = (a: OrderLine[], b: OrderLine[]) =>
  a.length === b.length &&
  a.every((l) => b.some((o) => o.isin === l.isin && o.quantity === l.quantity));

interface Props {
  /** Ordres calculés maintenant, vide si aucun achat n'est possible */
  lines: OrderLine[];
  budget: number;
  exportDate?: string;
  /** Dernier mois soldé : AAAA-MM */
  settled?: string;
  /** Achats faits le `on`. Absent tant que les cours ne sont pas chargés. */
  onRecord?: (purchases: Purchase[], on: Date) => void;
  /** Présent si un cours n'a pas répondu */
  onRetry?: () => void;
}

/** Ajoute un achat aux positions, après vérification du nombre de parts et du prix payé. */
export function RecordOrder({ lines, budget, exportDate, settled, onRecord, onRetry }: Props) {
  const { value: shown, save: saveShown } = useLocalStore<ShownOrder | null>(SHOWN_ORDER_KEY, null);
  const [draft, setDraft] = useState<DraftLine[] | null>(null);
  /** Jour de l'achat : AAAA-MM-JJ */
  const [day, setDay] = useState("");
  const today = parisDay(new Date());

  // Au départ vers BoursoBank, on garde l'ordre affiché : au retour, les cours auront
  // bougé et le calcul peut donner une part de plus ou de moins que l'ordre passé.
  // S'il diffère du calcul actuel, on demande s'il a été passé et rien ne le remplace avant.
  const pending =
    shown?.exportDate === exportDate &&
    shown &&
    (isUnsettledOrder(shown.at, settled, new Date()) ||
      (shown.budget === budget && !sameOrder(shown.lines, lines)))
      ? shown
      : null;

  useEffect(() => {
    if (draft || pending || lines.length === 0) return;
    const onChange = () => {
      if (document.visibilityState !== "hidden") return;
      saveShown({ at: new Date().toISOString(), budget, exportDate, lines });
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [draft, pending, lines, budget, exportDate, saveShown]);

  if (lines.length === 0 && !pending) return null;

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
      setDay(pending ? parisDay(new Date(pending.at)) : today);
      setDraft(
        (pending?.lines ?? lines).map((l) => ({
          ...l,
          quantity: String(l.quantity),
          price: String(l.price),
          quote: lines.find((current) => current.isin === l.isin)?.price ?? l.price,
        })),
      );
    };
    if (pending) {
      return (
        <div className="space-y-3 rounded-lg border p-4 text-sm">
          <p>
            Avez-vous passé l&apos;ordre affiché {fmtWeekday(pending.at)} à {fmtTime(pending.at)} :{" "}
            <strong>
              {pending.lines.map((l) => `${l.name}, ${fmtShares(l.quantity)}`).join(" ; ")}
            </strong>{" "}
            ? Le calcul a changé depuis.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button className="h-11 sm:h-9" disabled={!onRecord} onClick={open}>
              Oui, l&apos;ajouter
            </Button>
            <Button variant="outline" className="h-11 sm:h-9" onClick={() => saveShown(null)}>
              Non
            </Button>
          </div>
        </div>
      );
    }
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

  const purchases = draft.map(({ isin, name, free, quote, ...typed }): Purchase => {
    const quantity = Number(typed.quantity);
    const price = Number(typed.price);
    const fee = free ? 0 : estimateTradeFee(BROKER, quantity * price);
    return { isin, name, quantity, price, quote, fee };
  });
  const bought = purchases.filter((p) => p.quantity > 0);
  const complete =
    bought.length > 0 &&
    day >= FIRST_DAY &&
    day <= today &&
    purchases.every((p) => Number.isInteger(p.quantity) && p.quantity >= 0) &&
    bought.every((p) => p.price > 0);
  const spent = bought.reduce((s, p) => s + p.quantity * p.price + p.fee, 0);

  const edit = (index: number, change: Partial<DraftLine>) =>
    setDraft(draft.map((l, i) => (i === index ? { ...l, ...change } : l)));

  return (
    <form
      className="space-y-4 rounded-lg border p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!complete || !onRecord) return;
        saveShown(null);
        // Midi évite qu'un fuseau horaire change le jour
        onRecord(bought, day === today ? new Date() : new Date(`${day}T12:00`));
      }}
    >
      <p>
        Vérifiez avec l&apos;avis d&apos;opéré de BoursoBank, le reçu de l&apos;achat. Mettez 0 part si
        un ordre n&apos;est pas passé.
      </p>
      <label className="block space-y-1 sm:max-w-40">
        <span className="text-muted-foreground">Jour de l&apos;achat</span>
        <Input
          type="date"
          required
          min={FIRST_DAY}
          max={today}
          value={day}
          className="h-11 sm:h-9"
          onChange={(e) => setDay(e.target.value)}
        />
      </label>
      {draft.map((line, i) => (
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
      {complete && (
        <p className="text-muted-foreground">Total : {fmtPrice(spent)}, courtage compris.</p>
      )}
      {complete && spent > budget * 1.05 && (
        <p role="alert">
          C&apos;est plus que les {fmtPrice(budget)} à investir : vérifiez le nombre de parts et le
          prix.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="h-11 sm:h-9" disabled={!complete || !onRecord}>
          Ajouter à mes positions
        </Button>
        <Button type="button" variant="outline" className="h-11 sm:h-9" onClick={() => setDraft(null)}>
          Fermer
        </Button>
      </div>
    </form>
  );
}
