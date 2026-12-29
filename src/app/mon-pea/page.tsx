import type { Metadata } from "next";
import { MonPeaClient } from "./mon-pea-client";

export const metadata: Metadata = {
  title: "Mon PEA",
  description:
    "La valeur de votre PEA en direct et l'achat du mois : quoi acheter, combien et quand. Vos montants restent dans votre navigateur.",
};

export default function MonPeaPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Mon PEA</h1>
      <MonPeaClient />
    </div>
  );
}
