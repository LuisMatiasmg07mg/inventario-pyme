import type postgres from "postgres";
import { DuplicateSkuError, ProductNotFoundError } from "../errors";
import type { Movement, NewMovement, NewProduct, Product, ProductFields } from "../types";
import { resolveMovement } from "./movement-math";
import type { InventoryRepository, MovementQuery, Seed } from "./repository";

type ProductRow = {
  id: string; sku: string; name: string; category: string; unit: string;
  cost: number; price: number; min_stock: number; stock: number; updated_at: Date;
};
type MovementRow = {
  id: string; product_id: string; sku: string; name: string; unit: string;
  type: Movement["type"]; delta: number; unit_price: number; note: string; created_at: Date;
};

const toProduct = (r: ProductRow): Product => ({
  id: r.id, sku: r.sku, name: r.name, category: r.category, unit: r.unit, cost: r.cost, price: r.price,
  minStock: r.min_stock, stock: r.stock, updatedAt: r.updated_at.toISOString(),
});

const toMovement = (r: MovementRow): Movement => ({
  id: r.id, productId: r.product_id, sku: r.sku, productName: r.name, unit: r.unit, type: r.type,
  delta: r.delta, unitPrice: r.unit_price, note: r.note, createdAt: r.created_at.toISOString(),
});

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
const isUniqueViolation = (err: unknown) => (err as { code?: string }).code === "23505";

export class PostgresRepository implements InventoryRepository {
  constructor(private sql: postgres.Sql) {}

  async listProducts() {
    const rows = await this.sql<ProductRow[]>`select * from products order by name`;
    return rows.map(toProduct);
  }

  async getProduct(id: string) {
    if (!isUuid(id)) return null;
    const [row] = await this.sql<ProductRow[]>`select * from products where id = ${id}`;
    return row ? toProduct(row) : null;
  }

  async createProduct(input: NewProduct) {
    try {
      return await this.sql.begin(async (tx) => {
        const [row] = await tx<ProductRow[]>`
          insert into products (sku, name, category, unit, cost, price, min_stock, stock)
          values (${input.sku}, ${input.name}, ${input.category}, ${input.unit}, ${input.cost}, ${input.price}, ${input.minStock}, ${input.initialStock})
          returning *`;
        if (input.initialStock > 0) {
          await tx`insert into movements (product_id, type, delta, unit_price, note)
                   values (${row.id}, 'entrada', ${input.initialStock}, ${input.cost}, 'Stock inicial')`;
        }
        return toProduct(row);
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicateSkuError(input.sku);
      throw err;
    }
  }

  async updateProduct(id: string, f: ProductFields) {
    if (!isUuid(id)) return null;
    try {
      const [row] = await this.sql<ProductRow[]>`
        update products set sku = ${f.sku}, name = ${f.name}, category = ${f.category}, unit = ${f.unit},
          cost = ${f.cost}, price = ${f.price}, min_stock = ${f.minStock}, updated_at = now()
        where id = ${id} returning *`;
      return row ? toProduct(row) : null;
    } catch (err) {
      if (isUniqueViolation(err)) throw new DuplicateSkuError(f.sku);
      throw err;
    }
  }

  async recordMovement(input: NewMovement) {
    if (!isUuid(input.productId)) throw new ProductNotFoundError();
    return this.sql.begin(async (tx) => {
      // "for update" bloquea la fila: dos salidas simultáneas se ejecutan una después de la otra
      // y la segunda ve el stock ya descontado, así que nunca se vende lo que no hay.
      const [current] = await tx<ProductRow[]>`select * from products where id = ${input.productId} for update`;
      if (!current) throw new ProductNotFoundError();
      const { delta, unitPrice } = resolveMovement(toProduct(current), input);
      const [row] = await tx<ProductRow[]>`
        update products set stock = stock + ${delta}, updated_at = now() where id = ${input.productId} returning *`;
      const [m] = await tx<{ id: string; created_at: Date }[]>`
        insert into movements (product_id, type, delta, unit_price, note)
        values (${row.id}, ${input.type}, ${delta}, ${unitPrice}, ${input.note}) returning id, created_at`;
      const product = toProduct(row);
      const movement = toMovement({
        id: m.id, product_id: row.id, sku: row.sku, name: row.name, unit: row.unit, type: input.type,
        delta, unit_price: unitPrice, note: input.note, created_at: m.created_at,
      });
      return { movement, product };
    });
  }

  async listMovements({ productId, type, since, limit = 500 }: MovementQuery = {}) {
    if (productId && !isUuid(productId)) return [];
    const sql = this.sql;
    const rows = await sql<MovementRow[]>`
      select m.id, m.product_id, p.sku, p.name, p.unit, m.type, m.delta, m.unit_price, m.note, m.created_at
      from movements m join products p on p.id = m.product_id
      where true
        ${productId ? sql`and m.product_id = ${productId}` : sql``}
        ${type ? sql`and m.type = ${type}` : sql``}
        ${since ? sql`and m.created_at >= ${since}` : sql``}
      order by m.created_at desc, m.seq desc
      limit ${limit}`;
    return rows.map(toMovement);
  }

  async importProducts(rows: NewProduct[]) {
    return this.sql.begin(async (tx) => {
      let created = 0;
      let updated = 0;
      for (const r of rows) {
        // xmax = 0 solo en filas recién insertadas: así se distingue creado de actualizado.
        // El stock no se toca en productos existentes; cambia solo con movimientos.
        const [row] = await tx<{ id: string; inserted: boolean }[]>`
          insert into products (sku, name, category, unit, cost, price, min_stock, stock)
          values (${r.sku}, ${r.name}, ${r.category}, ${r.unit}, ${r.cost}, ${r.price}, ${r.minStock}, ${r.initialStock})
          on conflict (sku) do update set name = excluded.name, category = excluded.category, unit = excluded.unit,
            cost = excluded.cost, price = excluded.price, min_stock = excluded.min_stock, updated_at = now()
          returning id, (xmax = 0) as inserted`;
        if (row.inserted) {
          created++;
          if (r.initialStock > 0) {
            await tx`insert into movements (product_id, type, delta, unit_price, note)
                     values (${row.id}, 'entrada', ${r.initialStock}, ${r.cost}, 'Stock inicial (importación)')`;
          }
        } else updated++;
      }
      return { created, updated };
    });
  }

  async countProducts() {
    const [{ n }] = await this.sql<{ n: number }[]>`select count(*)::int as n from products`;
    return n;
  }

  async reset(seed: Seed) {
    await this.sql.begin(async (tx) => {
      await tx`delete from movements`;
      await tx`delete from products`;
      const products = seed.products.map((p) => ({
        sku: p.sku, name: p.name, category: p.category, unit: p.unit, cost: p.cost, price: p.price, min_stock: p.minStock, stock: p.stock,
      }));
      const inserted = await tx<{ id: string; sku: string }[]>`insert into products ${tx(products)} returning id, sku`;
      const ids = new Map(inserted.map((r) => [r.sku, r.id]));
      const movements = seed.movements.map((m) => ({
        product_id: ids.get(m.sku)!, type: m.type, delta: m.delta, unit_price: m.unitPrice, note: m.note, created_at: new Date(m.createdAt),
      }));
      for (let i = 0; i < movements.length; i += 1000) await tx`insert into movements ${tx(movements.slice(i, i + 1000))}`;
    });
  }
}
