import { describe, expect, it } from "vitest";
import { buildSeed } from "@/lib/seed";
import { stockStatus } from "@/lib/stats";

describe("datos de ejemplo", () => {
  const now = new Date("2026-03-15T20:00:00Z");
  const seed = buildSeed(now);

  it("son siempre los mismos para la misma fecha", () => {
    expect(buildSeed(now)).toEqual(seed);
  });

  it("el stock final es la suma de los movimientos y nunca pasa por negativo", () => {
    const running = new Map<string, number>();
    for (const m of seed.movements) {
      running.set(m.sku, (running.get(m.sku) ?? 0) + m.delta);
      expect(running.get(m.sku)).toBeGreaterThanOrEqual(0);
    }
    for (const p of seed.products) expect(running.get(p.sku)).toBe(p.stock);
  });

  it("no hay movimientos en el futuro y hay ventas casi todos los días", () => {
    expect(seed.movements.every((m) => new Date(m.createdAt) <= now)).toBe(true);
    const saleDays = new Set(seed.movements.filter((m) => m.type === "salida").map((m) => m.createdAt.slice(0, 10)));
    expect(saleDays.size).toBeGreaterThan(40);
  });

  it("deja algunos productos para reponer, para que la demo muestre alertas", () => {
    const low = seed.products.filter((p) => stockStatus(p) !== "ok");
    expect(low.length).toBeGreaterThanOrEqual(2);
    expect(low.length).toBeLessThan(seed.products.length / 2);
  });
});
