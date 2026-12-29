import type { Metadata } from "next";
import { MonPeaClient } from "./mon-pea-client";

export const metadata: Metadata = {
  title: "Mon PEA",
  description:
    "Suivez votre PEA BoursoBank à partir de l'export de vos positions : plus-values, prix de revient et répartition. Vos montants restent dans votre navigateur.",
};

export default function MonPeaPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mon PEA</h1>
        <p className="text-muted-foreground">
          Vos positions réelles, à partir de l&apos;export BoursoBank.
        </p>
      </div>
      <MonPeaClient />
    </div>
  );
}
