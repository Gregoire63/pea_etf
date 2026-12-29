"use client";

import { Button } from "@/components/ui/button";
import { createBackup } from "@/lib/pea-backup";

/** Enregistre les données de cet appareil dans un fichier. Rien ne passe par le serveur. */
export function BackupButton() {
  function download() {
    const url = URL.createObjectURL(
      new Blob([createBackup(localStorage)], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `pea-etf-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  return (
    <Button variant="outline" className="h-11 sm:h-9" onClick={download}>
      Sauvegarder
    </Button>
  );
}
