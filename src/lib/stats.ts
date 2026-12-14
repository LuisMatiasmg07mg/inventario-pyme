import { addDays, localDate } from "./format";
import type { Movement, Product, StockStatus } from "./types";

export function stockStatus(p: Pick<Product, "stock" | "minStock">): StockStatus {
  if (p.stock <= 0) return "agotado";
  if (p.stock <= p.minStock) return "bajo";
  return "ok";
}

/** Valor del inventario a precio de costo. */
export const inventoryValue = (products: Product[]) => products.reduce((sum, p) => sum + p.stock * p.cost, 0);

/** Lo que hay que comprar para dejar un producto en el doble de su mínimo. */
export const suggestedOrder = (p: Product) => Math.max(0, p.minStock * 2 - p.stock);

export const saleAmount = (m: Movement) => (m.type === "salida" ? -m.delta * m.unitPrice : 0);

export type DayTotal = { date: string; total: number; units: number };

/** Ventas por día en los últimos `days` días, terminando hoy. Los días sin ventas quedan en 0. */
export function dailySales(movements: Movement[], days: number, today: string, timeZone?: string): DayTotal[] {
  const from = addDays(today, -(days - 1));
  const series = new Map<string, DayTotal>();
  for (let i = 0; i < days; i++) {
    const date = addDays(from, i);
    series.set(date, { date, total: 0, units: 0 });
  }
  for (const m of movements) {
    if (m.type !== "salida") continue;
    const day = series.get(localDate(new Date(m.createdAt), timeZone));
    if (!day) continue;
    day.total += saleAmount(m);
    day.units += -m.delta;
  }
  return [...series.values()];
}

export type Period = { total: number; units: number; count: number };

/** Ventas entre dos fechas locales, ambas incluidas. */
export function salesBetween(movements: Movement[], from: string, to: string, timeZone?: string): Period {
  const out: Period = { total: 0, units: 0, count: 0 };
  for (const m of movements) {
    if (m.type !== "salida") continue;
    const d = localDate(new Date(m.createdAt), timeZone);
    if (d < from || d > to) continue;
    out.total += saleAmount(m);
    out.units += -m.delta;
    out.count++;
  }
  return out;
}

/** Variación porcentual; null cuando no hay base para comparar. */
export const change = (current: number, previous: number) =>
  previous === 0 ? null : ((current - previous) / previous) * 100;

export type TopProduct = { productId: string; name: string; sku: string; unit: string; units: number; total: number };

export function topSellers(movements: Movement[], limit = 5): TopProduct[] {
  const byProduct = new Map<string, TopProduct>();
  for (const m of movements) {
    if (m.type !== "salida") continue;
    const row = byProduct.get(m.productId) ?? { productId: m.productId, name: m.productName, sku: m.sku, unit: m.unit, units: 0, total: 0 };
    row.units += -m.delta;
    row.total += saleAmount(m);
    byProduct.set(m.productId, row);
  }
  return [...byProduct.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)).slice(0, limit);
}

export function valueByCategory(products: Product[]) {
  const map = new Map<string, number>();
  for (const p of products) map.set(p.category, (map.get(p.category) ?? 0) + p.stock * p.cost);
  return [...map.entries()].map(([category, value]) => ({ category, value })).sort((a, b) => b.value - a.value);
}
