export type MovementType = "entrada" | "salida" | "ajuste";

export type ProductFields = {
  sku: string;
  name: string;
  category: string;
  unit: string;
  /** Costo de compra por unidad, en pesos chilenos. */
  cost: number;
  /** Precio de venta por unidad, en pesos chilenos. */
  price: number;
  /** Bajo este nivel (o igual) el producto aparece como "stock bajo". */
  minStock: number;
};

export type Product = ProductFields & { id: string; stock: number; updatedAt: string };

export type NewProduct = ProductFields & { initialStock: number };

export type Movement = {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  unit: string;
  type: MovementType;
  /** Cambio de stock: positivo en entradas, negativo en salidas, cualquiera en ajustes. */
  delta: number;
  unitPrice: number;
  note: string;
  createdAt: string;
};

/**
 * Entradas y salidas llevan la cantidad que entra o sale.
 * Un ajuste lleva el stock contado físicamente: la diferencia queda registrada como movimiento.
 */
export type NewMovement = { productId: string; type: MovementType; quantity: number; note: string };

export type StockStatus = "ok" | "bajo" | "agotado";
