import type { Metadata } from "next";
import { ReglagesClient } from "./reglages-client";

export const metadata: Metadata = {
  title: "Réglages",
  description: "Répartition cible, positions, sauvegarde et plafond de votre PEA.",
  robots: { index: false },
};

export default function ReglagesPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Réglages</h1>
      <ReglagesClient />
    </div>
  );
}
