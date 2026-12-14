import type { Seed, SeedMovement } from "./db/repository";
import type { ProductFields } from "./types";

type SeedProduct = ProductFields & { initial: number; restock: boolean };

const P = (sku: string, name: string, category: string, unit: string, cost: number, price: number, minStock: number, initial: number, restock = true): SeedProduct =>
  ({ sku, name, category, unit, cost, price, minStock, initial, restock });

/** Catálogo de la ferretería de ejemplo. Los que tienen restock=false se dejan bajar para que haya alertas. */
const CATALOG: SeedProduct[] = [
  P("HER-001", "Martillo carpintero 16 oz", "Herramientas", "unidad", 5200, 8990, 5, 18),
  P("HER-002", "Destornillador paleta 6\"", "Herramientas", "unidad", 1400, 2490, 10, 35),
  P("HER-003", "Huincha de medir 5 m", "Herramientas", "unidad", 2300, 3990, 8, 25),
  P("HER-004", "Alicate universal 8\"", "Herramientas", "unidad", 3900, 6490, 6, 16),
  P("HER-005", "Llave ajustable 10\"", "Herramientas", "unidad", 4800, 7990, 5, 13, false),
  P("FIJ-001", "Tornillo volcanita 6x1\" (caja 100)", "Fijaciones", "caja", 1600, 2790, 15, 60),
  P("FIJ-002", "Clavo corriente 2\" (1 kg)", "Fijaciones", "kg", 1300, 2290, 20, 70),
  P("FIJ-003", "Tarugo plástico 8 mm (bolsa 50)", "Fijaciones", "bolsa", 900, 1690, 15, 45),
  P("FIJ-004", "Perno coche 3/8 x 3\"", "Fijaciones", "unidad", 180, 390, 50, 320),
  P("PIN-001", "Látex interior blanco 1 galón", "Pinturas", "galón", 7900, 12990, 8, 30),
  P("PIN-002", "Esmalte sintético negro 1/4 galón", "Pinturas", "unidad", 3900, 6490, 6, 20),
  P("PIN-003", "Rodillo chiporro 9\"", "Pinturas", "unidad", 1900, 3490, 10, 30),
  P("PIN-004", "Brocha 2\"", "Pinturas", "unidad", 900, 1790, 12, 40),
  P("PIN-005", "Diluyente sintético 1 L", "Pinturas", "litro", 1700, 2990, 10, 26, false),
  P("ELE-001", "Ampolleta LED 9 W E27", "Electricidad", "unidad", 990, 1990, 30, 120),
  P("ELE-002", "Cable eléctrico 1,5 mm", "Electricidad", "metro", 290, 590, 100, 600),
  P("ELE-003", "Enchufe doble embutido", "Electricidad", "unidad", 1900, 3490, 10, 30),
  P("ELE-004", "Alargador 3 tomas 3 m", "Electricidad", "unidad", 3200, 5490, 6, 18),
  P("GAS-001", "Cinta teflón 1/2\"", "Gasfitería", "unidad", 250, 590, 30, 100),
  P("GAS-002", "Llave de paso 1/2\"", "Gasfitería", "unidad", 3400, 5990, 6, 12, false),
  P("GAS-003", "Silicona transparente 280 ml", "Gasfitería", "unidad", 2100, 3790, 10, 30),
  P("SEG-001", "Guantes de trabajo", "Seguridad", "par", 1500, 2790, 15, 50),
  P("SEG-002", "Lentes de seguridad", "Seguridad", "unidad", 1300, 2490, 10, 30),
  P("SEG-003", "Mascarilla N95", "Seguridad", "unidad", 600, 1290, 20, 80),
];

/** Generador pseudoaleatorio con semilla: los mismos datos en cada carga. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const saleQty = (unit: string, rand: () => number) =>
  unit === "metro" ? 5 + Math.floor(rand() * 21) : unit === "unidad" && rand() < 0.1 ? 4 + Math.floor(rand() * 9) : 1 + Math.floor(rand() * 3);

/**
 * 60 días de historia que terminan en `now`: stock inicial, ventas de lunes a sábado,
 * reposiciones los lunes y alguna merma. El stock final sale de sumar los movimientos.
 */
export function buildSeed(now = new Date(), days = 60): Seed {
  const rand = mulberry32(20240611);
  const stock = new Map(CATALOG.map((p) => [p.sku, 0]));
  const movements: SeedMovement[] = [];
  const at = (daysAgo: number, hourLocal: number, minute: number) => {
    // Santiago está entre UTC-3 y UTC-4; UTC-4 basta para ubicar la hora dentro del horario de atención.
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - daysAgo);
    d.setUTCHours(hourLocal + 4, minute, 0, 0);
    return d;
  };
  const push = (sku: string, type: SeedMovement["type"], delta: number, unitPrice: number, note: string, when: Date) => {
    if (when > now) return;
    stock.set(sku, stock.get(sku)! + delta);
    movements.push({ sku, type, delta, unitPrice, note, createdAt: when.toISOString() });
  };

  for (const p of CATALOG) push(p.sku, "entrada", p.initial, p.cost, "Stock inicial", at(days, 9, 0));

  for (let ago = days - 1; ago >= 0; ago--) {
    const weekday = at(ago, 12, 0).getUTCDay();
    if (weekday === 0) continue;
    if (weekday === 1) {
      for (const p of CATALOG) {
        const s = stock.get(p.sku)!;
        if (p.restock && s <= p.minStock * 2) push(p.sku, "entrada", p.minStock * 3 - s, p.cost, "Reposición semanal", at(ago, 9, 15));
      }
    }
    const sales = (weekday === 6 ? 10 : 6) + Math.floor(rand() * 8);
    for (let i = 0; i < sales; i++) {
      const p = CATALOG[Math.floor(rand() * CATALOG.length)];
      const qty = saleQty(p.unit, rand);
      if (stock.get(p.sku)! < qty) continue;
      const hour = 9 + Math.floor(rand() * (weekday === 6 ? 5 : 10));
      push(p.sku, "salida", -qty, p.price, rand() < 0.15 ? "Venta con factura" : "", at(ago, hour, Math.floor(rand() * 60)));
    }
    if (ago % 15 === 7) {
      const p = CATALOG[Math.floor(rand() * CATALOG.length)];
      if (stock.get(p.sku)! > 0) push(p.sku, "ajuste", -1, p.cost, "Conteo físico: unidad dañada", at(ago, 19, 30));
    }
  }

  return {
    products: CATALOG.map((p) => ({
      sku: p.sku, name: p.name, category: p.category, unit: p.unit, cost: p.cost, price: p.price, minStock: p.minStock, stock: stock.get(p.sku)!,
    })),
    movements: movements.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}
