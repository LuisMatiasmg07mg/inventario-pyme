import { execFileSync } from "node:child_process";
import postgres from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { MemoryRepository } from "@/lib/db/memory";
import { PostgresRepository } from "@/lib/db/postgres";
import type { InventoryRepository } from "@/lib/db/repository";
import { DuplicateSkuError, InsufficientStockError, ProductNotFoundError } from "@/lib/errors";
import { buildSeed } from "@/lib/seed";
import { product } from "./helpers";

/** Las mismas pruebas corren contra la memoria y contra Postgres: las dos implementaciones deben comportarse igual. */
function contract(name: string, make: () => InventoryRepository, setup?: { before: () => Promise<void>; clean: () => Promise<void>; after: () => Promise<void> }) {
  describe(name, () => {
    let repo: InventoryRepository;
    if (setup) { beforeAll(setup.before); afterAll(setup.after); }
    beforeEach(async () => { await setup?.clean(); repo = make(); });

    it("el stock inicial queda registrado como una entrada", async () => {
      const p = await repo.createProduct(product({ initialStock: 12 }));
      expect(p.stock).toBe(12);
      const [m] = await repo.listMovements({ productId: p.id });
      expect(m).toMatchObject({ type: "entrada", delta: 12, unitPrice: 1000, note: "Stock inicial", sku: "TST-001" });
    });

    it("no permite SKU repetidos, ni al crear ni al editar", async () => {
      const a = await repo.createProduct(product());
      await expect(repo.createProduct(product({ name: "Otro" }))).rejects.toBeInstanceOf(DuplicateSkuError);
      const b = await repo.createProduct(product({ sku: "TST-002" }));
      await expect(repo.updateProduct(b.id, { ...product(), sku: "TST-001" })).rejects.toBeInstanceOf(DuplicateSkuError);
      expect((await repo.updateProduct(a.id, { ...product(), name: "Renombrado" }))?.name).toBe("Renombrado");
    });

    it("entrada suma, salida resta al precio de venta y ajuste deja el stock contado", async () => {
      const p = await repo.createProduct(product({ initialStock: 10 }));
      expect((await repo.recordMovement({ productId: p.id, type: "entrada", quantity: 5, note: "" })).product.stock).toBe(15);
      const sale = await repo.recordMovement({ productId: p.id, type: "salida", quantity: 4, note: "Boleta 1" });
      expect(sale.product.stock).toBe(11);
      expect(sale.movement).toMatchObject({ delta: -4, unitPrice: 1500, note: "Boleta 1" });
      const adj = await repo.recordMovement({ productId: p.id, type: "ajuste", quantity: 9, note: "Conteo" });
      expect(adj.movement.delta).toBe(-2);
      expect(adj.product.stock).toBe(9);
      expect((await repo.listMovements({ productId: p.id })).map((m) => m.type)).toEqual(["ajuste", "salida", "entrada", "entrada"]);
    });

    it("no vende más de lo que hay y no deja rastro del intento", async () => {
      const p = await repo.createProduct(product({ initialStock: 3 }));
      await expect(repo.recordMovement({ productId: p.id, type: "salida", quantity: 4, note: "" })).rejects.toMatchObject({ available: 3 });
      await expect(repo.recordMovement({ productId: p.id, type: "salida", quantity: 4, note: "" })).rejects.toBeInstanceOf(InsufficientStockError);
      expect((await repo.getProduct(p.id))?.stock).toBe(3);
      expect(await repo.listMovements({ productId: p.id })).toHaveLength(1);
    });

    it("las salidas simultáneas nunca dejan el stock negativo", async () => {
      const p = await repo.createProduct(product({ initialStock: 5 }));
      const results = await Promise.allSettled(Array.from({ length: 12 }, () =>
        repo.recordMovement({ productId: p.id, type: "salida", quantity: 1, note: "" })));
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(5);
      expect((await repo.getProduct(p.id))?.stock).toBe(0);
    });

    it("un producto inexistente da error claro", async () => {
      await expect(repo.recordMovement({ productId: "no-existe", type: "entrada", quantity: 1, note: "" })).rejects.toBeInstanceOf(ProductNotFoundError);
      await expect(repo.recordMovement({ productId: "00000000-0000-4000-8000-000000000000", type: "entrada", quantity: 1, note: "" })).rejects.toBeInstanceOf(ProductNotFoundError);
      expect(await repo.getProduct("no-existe")).toBeNull();
      expect(await repo.updateProduct("no-existe", product())).toBeNull();
    });

    it("importar crea los nuevos y actualiza los existentes sin tocar su stock", async () => {
      const existing = await repo.createProduct(product({ initialStock: 7 }));
      const result = await repo.importProducts([
        product({ name: "Nombre nuevo", price: 1800, initialStock: 999 }),
        product({ sku: "NEW-001", name: "Producto importado", initialStock: 4 }),
      ]);
      expect(result).toEqual({ created: 1, updated: 1 });
      const updated = await repo.getProduct(existing.id);
      expect(updated).toMatchObject({ name: "Nombre nuevo", price: 1800, stock: 7 });
      const created = (await repo.listProducts()).find((p) => p.sku === "NEW-001")!;
      expect(created.stock).toBe(4);
      expect((await repo.listMovements({ productId: created.id }))[0]).toMatchObject({ type: "entrada", delta: 4 });
    });

    it("filtra movimientos por tipo y fecha", async () => {
      const p = await repo.createProduct(product({ initialStock: 5 }));
      await repo.recordMovement({ productId: p.id, type: "salida", quantity: 1, note: "" });
      expect(await repo.listMovements({ type: "salida" })).toHaveLength(1);
      expect(await repo.listMovements({ since: new Date(Date.now() + 60_000) })).toHaveLength(0);
      expect(await repo.listMovements({ limit: 1 })).toHaveLength(1);
    });

    it("restaurar carga los datos de ejemplo completos", async () => {
      await repo.createProduct(product({ sku: "BORRAR-1" }));
      const seed = buildSeed(new Date("2026-03-15T20:00:00Z"));
      await repo.reset(seed);
      const products = await repo.listProducts();
      expect(products).toHaveLength(seed.products.length);
      expect(products.some((p) => p.sku === "BORRAR-1")).toBe(false);
      expect(await repo.listMovements({ limit: 100_000 })).toHaveLength(seed.movements.length);
    });
  });
}

contract("MemoryRepository", () => new MemoryRepository());

const url = process.env.DATABASE_URL;
if (url) {
  const sql = postgres(url, { onnotice: () => {}, max: 10 });
  contract("PostgresRepository", () => new PostgresRepository(sql), {
    before: async () => { execFileSync("node", ["scripts/migrate.mjs"], { env: process.env }); },
    clean: async () => { await sql`delete from movements`; await sql`delete from products`; },
    after: async () => { await sql`delete from movements`; await sql`delete from products`; },
  });

  describe("restricciones de la base de datos", () => {
    afterAll(async () => { await sql`delete from movements`; await sql`delete from products`; await sql.end(); });
    it("rechaza stock negativo aunque la aplicación se equivoque", async () => {
      await expect(sql`insert into products (sku, name, category, unit, cost, price, stock) values ('NEG-1', 'x', 'y', 'u', 1, 1, -1)`).rejects.toMatchObject({ code: "23514" });
    });
  });
} else {
  describe.skip("PostgresRepository (sin DATABASE_URL)", () => { it("se omite", () => {}); });
}
