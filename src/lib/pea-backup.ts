/** Sauvegarde des données gardées dans le navigateur, pour changer d'appareil. */

const APP = "pea-etf";

const KEYS = [
  "pea_snapshots",
  "pea_target",
  "pea_target_etfs",
  "pea_plan",
  "pea_before_purchase",
  "pea_budget",
  "pea_deposits",
  "pea_user_profile",
  "pea_broker",
  "pea_envelope",
  "pea_management_mode",
  "pea_score_weights",
];

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function createBackup(store: Store): string {
  const data = Object.fromEntries(
    KEYS.flatMap((key) => {
      const value = store.getItem(key);
      return value === null ? [] : [[key, value]];
    }),
  );
  return JSON.stringify({ app: APP, version: 1, data });
}

/** Contenu d'une sauvegarde, null si le fichier n'en est pas une. */
export function parseBackup(text: string): Record<string, string> | null {
  try {
    const { app, data } = JSON.parse(text) as { app?: unknown; data?: Record<string, unknown> };
    if (app !== APP || typeof data !== "object" || data === null) return null;
    const known = KEYS.flatMap((key) => (typeof data[key] === "string" ? [[key, data[key]]] : []));
    return known.length > 0 ? Object.fromEntries(known) : null;
  } catch {
    return null;
  }
}

/** Remplace toutes les données : ce qui manque dans la sauvegarde est effacé. */
export function restoreBackup(store: Store, data: Record<string, string>): void {
  for (const key of KEYS) {
    if (data[key] === undefined) store.removeItem(key);
    else store.setItem(key, data[key]);
  }
}
