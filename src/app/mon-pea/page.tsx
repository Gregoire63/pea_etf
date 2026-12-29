import type { Metadata } from "next";
import { MonPeaClient } from "./mon-pea-client";

export const metadata: Metadata = {
  title: "Mon PEA",
  description:
    "Quoi acheter, combien et quand dans votre PEA BoursoBank, à partir de l'export de vos positions et de votre répartition cible. Vos montants restent dans votre navigateur.",
};

export default function MonPeaPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mon PEA</h1>
        <p className="text-muted-foreground">
          Quoi acheter, combien et quand, à partir de vos positions réelles et de votre cible.
        </p>
      </div>
      <MonPeaClient />
    </div>
  );
}
