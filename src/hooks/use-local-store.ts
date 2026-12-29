"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const CHANGE_EVENT = "pea-store-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // stockage bloqué par le navigateur
  }
}

/**
 * Valeur JSON gardée dans le navigateur. `value` vaut undefined pendant le rendu serveur,
 * `fallback` (une constante) si rien n'est enregistré. `save(null)` efface ;
 * renvoie false si le navigateur refuse l'écriture.
 */
export function useLocalStore<T>(key: string, fallback: T) {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => undefined,
  );

  const value = useMemo((): T | undefined => {
    if (raw === undefined) return undefined;
    if (raw === null) return fallback;
    try {
      return (JSON.parse(raw) as T | null) ?? fallback;
    } catch {
      return fallback;
    }
  }, [raw, fallback]);

  const save = useCallback(
    (next: T | null): boolean => {
      try {
        if (next === null) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(next));
      } catch {
        return false;
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
      return true;
    },
    [key],
  );

  return { value, save };
}
