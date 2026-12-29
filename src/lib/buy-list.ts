export interface BuyLine<E extends { price: number } = { price: number }> {
  label: string;
  /** Montant déjà détenu sur cet indice */
  amount: number;
  /** Poids cible en % */
  target: number;
  etf: E;
  /** Courtage pour un ordre de ce montant */
  fee: (orderAmount: number) => number;
}

export interface BuyOrder<L> {
  line: L;
  quantity: number;
  amount: number;
  fee: number;
}

export interface BuyList<L> {
  orders: BuyOrder<L>[];
  /** Somme restante, trop petite pour une part de plus */
  left: number;
  /** Plus petite somme permettant un ordre. null si aucune ligne n'est sous sa cible. */
  minBudget: number | null;
}

/**
 * Répartit une somme entre les lignes en retard sur leur cible, en parts entières.
 * Ne vend jamais : une ligne au-dessus de sa cible n'est simplement pas achetée.
 */
export function computeBuyList<L extends BuyLine>(
  lines: L[],
  /** Valeur de tout le PEA, y compris les titres sans cible */
  total: number,
  budget: number,
  minOrder: number,
): BuyList<L> {
  const costOf = (l: L, quantity: number) => {
    const amount = quantity * l.etf.price;
    return amount + l.fee(amount);
  };
  const behind = lines
    .map((line) => ({
      line,
      need: ((total + budget) * line.target) / 100 - line.amount,
      minCost: costOf(line, Math.ceil(minOrder / line.etf.price)),
    }))
    .filter((c) => c.need > 0)
    .sort((a, b) => b.need - a.need);

  const minBudget = behind.length > 0 ? Math.min(...behind.map((c) => c.minCost)) : null;

  // Trop de lignes pour la somme : on garde les plus en retard, les autres attendront le prochain versement
  let active = behind.filter((c) => c.minCost <= budget);
  const share = (c: (typeof active)[number]) =>
    (budget * c.need) / active.reduce((s, a) => s + a.need, 0);
  while (active.length > 1 && active.some((c) => share(c) < c.minCost)) {
    const dropped = active.findLast((c) => share(c) < c.minCost);
    active = active.filter((c) => c !== dropped);
  }

  const picks = active.map((c) => {
    let quantity = Math.floor(share(c) / c.line.etf.price);
    while (quantity > 0 && costOf(c.line, quantity) > share(c)) quantity--;
    return { ...c, quantity };
  });

  // Les parts entières laissent un reste : une part de plus à la ligne la plus en retard, tant que possible
  let left = budget - picks.reduce((s, p) => s + costOf(p.line, p.quantity), 0);
  for (;;) {
    const next = picks
      .map((p) => ({ p, extra: costOf(p.line, p.quantity + 1) - costOf(p.line, p.quantity) }))
      .filter(({ extra }) => extra <= left)
      .sort((a, b) => remaining(b.p) - remaining(a.p))[0];
    if (!next) break;
    next.p.quantity++;
    left -= next.extra;
  }

  return {
    orders: picks.map(({ line, quantity }) => {
      const amount = quantity * line.etf.price;
      return { line, quantity, amount, fee: line.fee(amount) };
    }),
    left,
    minBudget,
  };
}

function remaining(p: { need: number; quantity: number; line: BuyLine }): number {
  return p.need - p.quantity * p.line.etf.price;
}
