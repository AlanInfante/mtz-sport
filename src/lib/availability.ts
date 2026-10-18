const LOW_STOCK_THRESHOLD = 5;

/** Human-readable stock state, shared by server-rendered lists and the client purchase panel. */
export function availabilityLabel(available: number): string {
  if (available <= 0) return "Sin stock";
  if (available <= LOW_STOCK_THRESHOLD) return `¡Últimas ${available} unidades!`;
  return "Disponible";
}
