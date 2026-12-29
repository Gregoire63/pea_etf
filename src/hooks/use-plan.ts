"use client";

import { useMemo } from "react";
import { useLocalStore } from "@/hooks/use-local-store";
import { NO_PLAN, PLAN_KEY, type PeaPlan } from "@/lib/pea-plan";

/** Plan d'achat mensuel. Reprend la somme saisie avant qu'il existe (pea_budget). */
export function usePlan() {
  const { value: stored, save } = useLocalStore<PeaPlan | null>(PLAN_KEY, null);
  const { value: budget = 0 } = useLocalStore<number>("pea_budget", 0);
  const plan = useMemo(() => stored ?? { ...NO_PLAN, amount: budget }, [stored, budget]);
  return { plan, save };
}
