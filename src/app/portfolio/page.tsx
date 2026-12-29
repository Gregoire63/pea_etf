import { getAllEtfsRanked } from "@/lib/etf-data";
import { PortfolioClient } from "./portfolio-client";
import type { EtfRankedEntry } from "@/types/etf";
import type { Metadata } from "next";

export const revalidate = 3600;
// Seul le classement est mis en cache, pas les 1 000 fiches lues pour le calculer
export const fetchCache = "default-no-store";

export const metadata: Metadata = {
  title: "Mon Portfolio PEA",
  description:
    "Choisissez la répartition de votre PEA selon votre horizon et projetez votre patrimoine jusqu'à la retraite.",
};

export default function PortfolioPage() {
  // Démarre le fetch immédiatement mais sans l'attendre :
  // le profil et la projection s'affichent instantanément,
  // seule la section Stratégie ETF attend les données.
  const etfsPromise = getAllEtfsRanked().catch((): EtfRankedEntry[] => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mon Portfolio</h1>
        <p className="text-muted-foreground">
          Choisissez votre répartition et projetez-la jusqu&apos;à la retraite.
        </p>
      </div>
      <PortfolioClient etfsPromise={etfsPromise} />
    </div>
  );
}
