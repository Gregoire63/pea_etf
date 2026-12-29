"use client";

import { useRef, useState, type DragEvent } from "react";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateFromFileName, parsePositionsCsv } from "@/lib/boursobank-export";
import { createBackup, parseBackup, restoreBackup } from "@/lib/pea-backup";
import type { ImportResult } from "@/hooks/use-snapshots";
import type { PeaSnapshot } from "@/lib/pea-holdings";
import { cn } from "@/lib/utils";

interface Props {
  onImport: (snapshot: PeaSnapshot) => ImportResult;
  compact?: boolean;
}

export function ImportZone({ onImport, compact = false }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function importFile(file: File | undefined) {
    if (!file) return;
    setSaved(false);
    setError(null);
    try {
      const text = await file.text();
      const backup = parseBackup(text);
      if (backup) {
        // Une cible ou un profil peuvent exister sans aucune position
        const hasData = parseBackup(createBackup(localStorage)) !== null;
        if (hasData && !window.confirm("Remplacer les données de cet appareil par cette sauvegarde ?")) return;
        restoreBackup(localStorage, backup);
        window.location.reload();
        return;
      }
      const positions = parsePositionsCsv(text);
      const date = dateFromFileName(file.name) ?? new Date(file.lastModified);
      const result = onImport({ date: date.toISOString(), positions });
      setSaved(result === "saved");
      if (result === "refused") {
        setError("Votre navigateur refuse d'enregistrer l'export (navigation privée ?).");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fichier illisible.");
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    void importFile(e.dataTransfer.files[0]);
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        "rounded-xl border border-dashed bg-card p-6 transition-colors",
        dragging && "border-primary bg-accent",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-prose space-y-1">
          <h2 className="font-semibold">
            {compact ? "Mettre à jour avec un nouvel export" : "Importez vos positions"}
          </h2>
          <p className="text-sm text-muted-foreground">
            Sur BoursoBank, ouvrez votre PEA, onglet Positions, puis « Exporter en CSV ». Glissez le
            fichier ici ou choisissez-le. Une sauvegarde de cette app marche aussi.
          </p>
          {!compact && (
            <p className="text-sm text-muted-foreground">
              Vos quantités et vos montants restent dans ce navigateur. Seuls les codes ISIN sont
              envoyés, pour récupérer les cours.
            </p>
          )}
        </div>
        <Button variant={compact ? "outline" : "default"} onClick={() => inputRef.current?.click()}>
          <FileUp />
          Choisir le fichier
        </Button>
        <input
          ref={inputRef}
          type="file"
          // Android range souvent les CSV sous un autre type que text/csv
          accept=".csv,text/csv,text/comma-separated-values,application/csv,application/vnd.ms-excel,.json,application/json"
          aria-label="Export CSV des positions BoursoBank, ou sauvegarde de l'app"
          className="hidden"
          onChange={(e) => {
            void importFile(e.target.files?.[0]);
            e.target.value = ""; // permet de rechoisir le même fichier
          }}
        />
      </div>
      {saved && (
        <p role="status" className="mt-3 text-sm font-medium">
          Positions mises à jour.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
