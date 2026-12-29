"use client";

import { useEffect } from "react";

const MAX_HIDDEN_MS = 30 * 60 * 1000;

/**
 * Installée sur un téléphone, l'app reste ouverte en arrière-plan pendant des jours, et
 * l'iPhone n'y offre aucun bouton pour recharger. Au retour, on recharge donc les cours.
 */
export function ReloadOnReturn() {
  useEffect(() => {
    let hiddenAt = 0;
    const onChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > MAX_HIDDEN_MS && navigator.onLine) {
        window.location.reload();
      }
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  return null;
}
