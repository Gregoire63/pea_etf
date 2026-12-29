import type { MetadataRoute } from "next";

/** Installation sur l'écran d'accueil : l'app s'ouvre en plein écran, sur Mon PEA. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "PEA ETF",
    short_name: "PEA ETF",
    description: "Quoi acheter, combien et quand dans votre PEA.",
    lang: "fr",
    start_url: "/mon-pea",
    scope: "/",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
