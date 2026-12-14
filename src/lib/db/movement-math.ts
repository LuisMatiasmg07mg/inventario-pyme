import { InsufficientStockError } from "../errors";
import type { NewMovement, Product } from "../types";

/** Cambio de stock y precio unitario de un movimiento. Compartido por las dos implementaciones del repositorio. */
export function resolveMovement(product: Pick<Product, "stock" | "cost" | "price">, input: NewMovement) {
  const delta = input.type === "entrada" ? input.quantity : input.type === "salida" ? -input.quantity : input.quantity - product.stock;
  if (product.stock + delta < 0) throw new InsufficientStockError(product.stock);
  const unitPrice = input.type === "salida" ? product.price : product.cost;
  return { delta, unitPrice };
}
