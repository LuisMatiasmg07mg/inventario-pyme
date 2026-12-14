import type { Movement, NewProduct } from "@/lib/types";

export const product = (over: Partial<NewProduct> = {}): NewProduct => ({
  sku: "TST-001", name: "Producto de prueba", category: "Herramientas", unit: "unidad",
  cost: 1000, price: 1500, minStock: 2, initialStock: 0, ...over,
});

let n = 0;
export const movement = (over: Partial<Movement> = {}): Movement => ({
  id: `m${n++}`, productId: "p1", sku: "TST-001", productName: "Producto", unit: "unidad",
  type: "salida", delta: -1, unitPrice: 1000, note: "", createdAt: "2026-03-10T15:00:00.000Z", ...over,
});
