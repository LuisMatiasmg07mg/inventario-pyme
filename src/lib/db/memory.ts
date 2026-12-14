import { DuplicateSkuError, ProductNotFoundError } from "../errors";
import type { Movement, NewMovement, NewProduct, Product, ProductFields } from "../types";
import { resolveMovement } from "./movement-math";
import type { InventoryRepository, MovementQuery, Seed } from "./repository";

/** Repositorio en memoria: lo usa el modo demo (sin DATABASE_URL) y las pruebas. */
export class MemoryRepository implements InventoryRepository {
  private products = new Map<string, Product>();
  private movements: Movement[] = [];

  constructor(seed?: Seed) {
    if (seed) this.load(seed);
  }

  private load(seed: Seed) {
    this.products.clear();
    this.movements = [];
    const bySku = new Map<string, Product>();
    for (const p of seed.products) {
      const product: Product = { ...p, id: crypto.randomUUID(), updatedAt: new Date().toISOString() };
      this.products.set(product.id, product);
      bySku.set(p.sku, product);
    }
    for (const m of seed.movements) {
      const p = bySku.get(m.sku)!;
      this.movements.push({ ...m, id: crypto.randomUUID(), productId: p.id, productName: p.name, unit: p.unit });
    }
  }

  private findBySku(sku: string) {
    return [...this.products.values()].find((p) => p.sku === sku);
  }

  async listProducts() {
    return [...this.products.values()].map((p) => ({ ...p })).sort((a, b) => a.name.localeCompare(b.name, "es"));
  }

  async getProduct(id: string) {
    const p = this.products.get(id);
    return p ? { ...p } : null;
  }

  async createProduct(input: NewProduct) {
    if (this.findBySku(input.sku)) throw new DuplicateSkuError(input.sku);
    const { initialStock, ...fields } = input;
    const product: Product = { ...fields, id: crypto.randomUUID(), stock: 0, updatedAt: new Date().toISOString() };
    this.products.set(product.id, product);
    if (initialStock > 0) await this.recordMovement({ productId: product.id, type: "entrada", quantity: initialStock, note: "Stock inicial" });
    return { ...this.products.get(product.id)! };
  }

  async updateProduct(id: string, fields: ProductFields) {
    const p = this.products.get(id);
    if (!p) return null;
    const other = this.findBySku(fields.sku);
    if (other && other.id !== id) throw new DuplicateSkuError(fields.sku);
    Object.assign(p, fields, { updatedAt: new Date().toISOString() });
    for (const m of this.movements) if (m.productId === id) Object.assign(m, { sku: p.sku, productName: p.name, unit: p.unit });
    return { ...p };
  }

  async recordMovement(input: NewMovement) {
    const p = this.products.get(input.productId);
    if (!p) throw new ProductNotFoundError();
    // Todo es síncrono a partir de aquí, así que dos llamadas no pueden intercalarse.
    const { delta, unitPrice } = resolveMovement(p, input);
    p.stock += delta;
    p.updatedAt = new Date().toISOString();
    const movement: Movement = {
      id: crypto.randomUUID(), productId: p.id, sku: p.sku, productName: p.name, unit: p.unit,
      type: input.type, delta, unitPrice, note: input.note, createdAt: new Date().toISOString(),
    };
    this.movements.push(movement);
    return { movement: { ...movement }, product: { ...p } };
  }

  async listMovements({ productId, type, since, limit = 500 }: MovementQuery = {}) {
    // Se invierte antes de ordenar (el orden es estable) para que, a igual hora, el último registrado salga primero.
    return [...this.movements].reverse()
      .filter((m) => (!productId || m.productId === productId) && (!type || m.type === type) && (!since || new Date(m.createdAt) >= since))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map((m) => ({ ...m }));
  }

  async importProducts(rows: NewProduct[]) {
    let created = 0;
    let updated = 0;
    for (const row of rows) {
      const existing = this.findBySku(row.sku);
      if (existing) {
        const { sku, name, category, unit, cost, price, minStock } = row;
        await this.updateProduct(existing.id, { sku, name, category, unit, cost, price, minStock });
        updated++;
      } else {
        await this.createProduct(row);
        created++;
      }
    }
    return { created, updated };
  }

  async countProducts() {
    return this.products.size;
  }

  async reset(seed: Seed) {
    this.load(seed);
  }
}
