"use client";

import { useLocalStore } from "@/hooks/use-local-store";
import { fmtTime } from "@/lib/pea-format";
import { addSnapshot, newerSameDay, type PeaSnapshot } from "@/lib/pea-holdings";

const NO_SNAPSHOTS: PeaSnapshot[] = [];

/** État d'avant le dernier achat noté. Gardé dans le navigateur : l'app se recharge au retour de BoursoBank. */
export const BEFORE_PURCHASE_KEY = "pea_before_purchase";

/** `refused` : le navigateur n'a pas pu écrire. `cancelled` : l'utilisateur a gardé ses positions. */
export type ImportResult = "saved" | "refused" | "cancelled";

/** Relevés de positions gardés dans le navigateur. `snapshots` vaut undefined pendant le rendu serveur. */
export function useSnapshots() {
  const { value: snapshots, save } = useLocalStore("pea_snapshots", NO_SNAPSHOTS);

  const add = (added: PeaSnapshot): boolean => {
    // Demande au navigateur de ne pas effacer ces données s'il manque de place
    void navigator.storage?.persist?.();
    return save(addSnapshot(snapshots ?? NO_SNAPSHOTS, added));
  };

  const importExport = (added: PeaSnapshot): ImportResult => {
    const newer = newerSameDay(snapshots ?? NO_SNAPSHOTS, added);
    if (
      newer &&
      !window.confirm(
        `Cet export est plus ancien que vos positions enregistrées à ${fmtTime(newer.date)}. Les remplacer ? Un achat noté depuis serait perdu.`,
      )
    ) {
      return "cancelled";
    }
    return add(added) ? "saved" : "refused";
  };

  return { snapshots, save, add, importExport };
}
