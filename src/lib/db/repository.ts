import type { Movement, NewMovement, NewProduct, Product, ProductFields } from "../types";

export type MovementQuery = { productId?: string; type?: Movement["type"]; since?: Date; limit?: number };

export type SeedMovement = { sku: string; type: Movement["type"]; delta: number; unitPrice: number; note: string; createdAt: string };
export type Seed = { products: (ProductFields & { stock: number })[]; movements: SeedMovement[] };

export interface InventoryRepository {
  listProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | null>;
  /** Crea el producto; si trae stock inicial, lo registra como una entrada. */
  createProduct(input: NewProduct): Promise<Product>;
  updateProduct(id: string, fields: ProductFields): Promise<Product | null>;
  /** Registra el movimiento y actualiza el stock en una sola operación atómica. */
  recordMovement(input: NewMovement): Promise<{ movement: Movement; product: Product }>;
  listMovements(query?: MovementQuery): Promise<Movement[]>;
  /** Crea los SKU nuevos y actualiza los datos de los existentes, todo o nada. */
  importProducts(rows: NewProduct[]): Promise<{ created: number; updated: number }>;
  countProducts(): Promise<number>;
  /** Borra todo y carga los datos de ejemplo. */
  reset(seed: Seed): Promise<void>;
}
