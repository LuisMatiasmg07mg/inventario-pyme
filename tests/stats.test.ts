import { describe, expect, it } from "vitest";
import { change, dailySales, inventoryValue, salesBetween, stockStatus, suggestedOrder, topSellers, valueByCategory } from "@/lib/stats";
import type { Product } from "@/lib/types";
import { movement } from "./helpers";

const p = (over: Partial<Product>): Product => ({
  id: "p", sku: "S", name: "N", category: "A", unit: "unidad", cost: 100, price: 150, minStock: 5, stock: 10, updatedAt: "", ...over,
});

describe("estado del stock", () => {
  it("separa agotado, bajo (incluye el mínimo) y ok", () => {
    expect(stockStatus({ stock: 0, minStock: 5 })).toBe("agotado");
    expect(stockStatus({ stock: 5, minStock: 5 })).toBe("bajo");
    expect(stockStatus({ stock: 6, minStock: 5 })).toBe("ok");
    expect(stockStatus({ stock: 0, minStock: 0 })).toBe("agotado");
  });

  it("sugiere pedir hasta el doble del mínimo", () => {
    expect(suggestedOrder(p({ stock: 3, minStock: 5 }))).toBe(7);
    expect(suggestedOrder(p({ stock: 20, minStock: 5 }))).toBe(0);
  });
});

describe("valores", () => {
  it("valoriza el inventario a costo y lo agrupa por categoría", () => {
    const products = [p({ stock: 10, cost: 100, category: "A" }), p({ stock: 2, cost: 1000, category: "B" }), p({ stock: 1, cost: 50, category: "A" })];
    expect(inventoryValue(products)).toBe(3050);
    expect(valueByCategory(products)).toEqual([{ category: "B", value: 2000 }, { category: "A", value: 1050 }]);
  });
});

describe("ventas", () => {
  it("agrupa por día en hora de Santiago, no en UTC", () => {
    // 02:00 UTC del 11 de marzo es todavía 10 de marzo en Santiago (UTC-3).
    const m = [movement({ createdAt: "2026-03-11T02:00:00.000Z", delta: -2, unitPrice: 500 })];
    const days = dailySales(m, 3, "2026-03-11", "America/Santiago");
    expect(days.map((d) => d.date)).toEqual(["2026-03-09", "2026-03-10", "2026-03-11"]);
    expect(days[1]).toEqual({ date: "2026-03-10", total: 1000, units: 2 });
    expect(days[2].total).toBe(0);
  });

  it("solo cuenta salidas y respeta el rango", () => {
    const ms = [
      movement({ createdAt: "2026-03-10T15:00:00Z", delta: -1, unitPrice: 1000 }),
      movement({ createdAt: "2026-03-10T15:00:00Z", type: "entrada", delta: 50, unitPrice: 700 }),
      movement({ createdAt: "2026-03-10T15:00:00Z", type: "ajuste", delta: -3, unitPrice: 700 }),
      movement({ createdAt: "2026-02-01T15:00:00Z", delta: -9, unitPrice: 1000 }),
    ];
    expect(salesBetween(ms, "2026-03-01", "2026-03-31", "America/Santiago")).toEqual({ total: 1000, units: 1, count: 1 });
  });

  it("calcula la variación y no divide por cero", () => {
    expect(change(150, 100)).toBe(50);
    expect(change(50, 100)).toBe(-50);
    expect(change(10, 0)).toBeNull();
  });

  it("ordena los más vendidos por monto", () => {
    const ms = [
      movement({ productId: "a", productName: "A", delta: -10, unitPrice: 100 }),
      movement({ productId: "b", productName: "B", delta: -1, unitPrice: 5000 }),
      movement({ productId: "a", productName: "A", delta: -5, unitPrice: 100 }),
    ];
    expect(topSellers(ms).map((t) => [t.productId, t.units, t.total])).toEqual([["b", 1, 5000], ["a", 15, 1500]]);
  });
});
