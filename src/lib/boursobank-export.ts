/**
 * Lecture de l'export CSV « Positions » de BoursoBank.
 *
 * Format constaté en décembre 2026 : UTF-8 avec BOM, séparateur « ; »,
 * nombres à la française (« 1 234,56 »), en-têtes en anglais :
 * name;isin;quantity;buyingPrice;lastPrice;intradayVariation;amount;amountVariation;variation
 */

export interface PeaPosition {
  isin: string;
  name: string;
  quantity: number;
  /** Prix de revient unitaire moyen */
  buyingPrice: number;
  /** Cours au moment de l'export */
  lastPrice: number;
  /** Valeur de la ligne */
  amount: number;
  /** Plus ou moins-value latente en euros */
  gain: number;
}

const COLUMNS = {
  name: "name",
  isin: "isin",
  quantity: "quantity",
  buyingPrice: "buyingPrice",
  lastPrice: "lastPrice",
  amount: "amount",
  gain: "amountVariation",
} as const;

const ISIN = /^[A-Z]{2}[A-Z0-9]{9}\d$/;

function splitLine(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (c === ";" && !quoted) {
      cells.push(cell.trim());
      cell = "";
    } else {
      cell += c;
    }
  }
  cells.push(cell.trim());
  return cells;
}

/** « 1 234,56 » → 1234.56. NaN si la cellule est vide ou illisible. */
function parseFrenchNumber(raw: string): number {
  const cleaned = raw.replace(/\s/g, "").replace(",", ".");
  return cleaned === "" ? NaN : Number(cleaned);
}

/** Lève une erreur lisible par l'utilisateur si le fichier n'est pas un export de positions. */
export function parsePositionsCsv(text: string): PeaPosition[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");

  const header = lines.length > 0 ? splitLine(lines[0]) : [];
  const missing = Object.values(COLUMNS).filter((c) => !header.includes(c));
  if (missing.length > 0) {
    throw new Error(
      "Ce fichier n'est pas un export de positions BoursoBank. " +
        `Colonnes absentes : ${missing.join(", ")}.`,
    );
  }

  const positions = lines.slice(1).map((line, i) => {
    const cells = splitLine(line);
    const cell = (column: string) => cells[header.indexOf(column)] ?? "";
    const position: PeaPosition = {
      name: cell(COLUMNS.name),
      isin: cell(COLUMNS.isin),
      quantity: parseFrenchNumber(cell(COLUMNS.quantity)),
      buyingPrice: parseFrenchNumber(cell(COLUMNS.buyingPrice)),
      lastPrice: parseFrenchNumber(cell(COLUMNS.lastPrice)),
      amount: parseFrenchNumber(cell(COLUMNS.amount)),
      gain: parseFrenchNumber(cell(COLUMNS.gain)),
    };
    const { quantity, buyingPrice, lastPrice, amount, gain } = position;
    const readable = [quantity, buyingPrice, lastPrice, amount, gain].every(Number.isFinite);
    if (!ISIN.test(position.isin) || !readable) {
      throw new Error(`Ligne ${i + 2} illisible : ${position.name || line.slice(0, 40)}.`);
    }
    return position;
  });

  if (positions.length === 0) {
    throw new Error("Cet export ne contient aucune position.");
  }
  return positions;
}

/** Date contenue dans le nom du fichier (export-positions-…-JJ-MM-AAAA_hh-mm-ss.csv). */
export function dateFromFileName(fileName: string): Date | null {
  const m = fileName.match(/(\d{2})-(\d{2})-(\d{4})_(\d{2})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [day, month, year, hours, minutes, seconds] = m.slice(1).map(Number);
  return new Date(year, month - 1, day, hours, minutes, seconds);
}
