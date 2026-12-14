import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRepository } from "@/lib/db/memory";
import { productsWorkbook } from "@/lib/spreadsheet";
import { product } from "./helpers";

let repo = new MemoryRepository();
vi.mock("@/lib/db", () => ({ getRepository: async () => repo, isDemoMode: () => true }));

const { POST: createProduct } = await import("@/app/api/products/route");
const { PATCH: updateProduct } = await import("@/app/api/products/[id]/route");
const { POST: createMovement } = await import("@/app/api/movements/route");
const { POST: importFile } = await import("@/app/api/import/route");
const { GET: exportFile } = await import("@/app/api/export/route");
const { POST: login } = await import("@/app/api/login/route");
const { middleware } = await import("@/middleware");

const json = (url: string, body: unknown, method = "POST") =>
  new Request(`http://x${url}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const upload = (name: string, data: BlobPart, confirm = false) => {
  const form = new FormData();
  form.set("file", new File([data], name));
  if (confirm) form.set("confirmar", "1");
  return new Request("http://x/api/import", { method: "POST", body: form });
};

beforeEach(() => { repo = new MemoryRepository(); });

describe("productos", () => {
  it("crea con 201 y devuelve los errores por campo con 422", async () => {
    const ok = await createProduct(json("/api/products", product({ sku: "abc-1", initialStock: 3 })));
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ sku: "ABC-1", stock: 3 });

    const bad = await createProduct(json("/api/products", { ...product(), name: "", cost: -5 }));
    expect(bad.status).toBe(422);
    const { fields } = await bad.json();
    expect(Object.keys(fields).sort()).toEqual(["cost", "name"]);
  });

  it("un SKU repetido es un conflicto 409 marcado en el campo", async () => {
    await createProduct(json("/api/products", product()));
    const res = await createProduct(json("/api/products", product()));
    expect(res.status).toBe(409);
    expect((await res.json()).fields.sku[0]).toMatch(/TST-001/);
  });

  it("editar un producto que no existe da 404", async () => {
    const res = await updateProduct(json("/api/products/x", product(), "PATCH"), { params: Promise.resolve({ id: "x" }) });
    expect(res.status).toBe(404);
  });
});

describe("movimientos", () => {
  it("vender más de lo que hay da 409 y explica cuánto queda", async () => {
    const p = await repo.createProduct(product({ initialStock: 2 }));
    const res = await createMovement(json("/api/movements", { productId: p.id, type: "salida", quantity: 3 }));
    expect(res.status).toBe(409);
    expect((await res.json()).fields.quantity[0]).toBe("No hay stock suficiente: quedan 2");
  });

  it("cantidad cero solo es válida en un ajuste", async () => {
    const p = await repo.createProduct(product({ initialStock: 2 }));
    expect((await createMovement(json("/api/movements", { productId: p.id, type: "entrada", quantity: 0 }))).status).toBe(422);
    const res = await createMovement(json("/api/movements", { productId: p.id, type: "ajuste", quantity: 0, note: "Se perdió" }));
    expect(res.status).toBe(201);
    expect((await res.json()).product.stock).toBe(0);
  });
});

describe("importar Excel", () => {
  it("primero muestra qué pasaría y solo guarda al confirmar", async () => {
    await repo.createProduct(product({ sku: "HER-001", initialStock: 1 }));
    const file = await productsWorkbook([
      { id: "a", sku: "HER-001", name: "Martillo nuevo", category: "Herramientas", unit: "unidad", cost: 1, price: 2, minStock: 1, stock: 50, updatedAt: "" },
      { id: "b", sku: "HER-002", name: "Serrucho", category: "Herramientas", unit: "unidad", cost: 1, price: 2, minStock: 1, stock: 8, updatedAt: "" },
    ]);

    const preview = await (await importFile(upload("productos.xlsx", new Uint8Array(file)))).json();
    expect(preview).toMatchObject({ create: [{ sku: "HER-002", stock: 8 }], update: [{ sku: "HER-001" }], errors: [] });
    expect(await repo.countProducts()).toBe(1);

    const saved = await (await importFile(upload("productos.xlsx", new Uint8Array(file), true))).json();
    expect(saved.saved).toEqual({ created: 1, updated: 1 });
    const products = await repo.listProducts();
    expect(products.find((p) => p.sku === "HER-001")).toMatchObject({ name: "Martillo nuevo", stock: 1 });
  });

  it("no guarda nada si hay filas con errores", async () => {
    const csv = "sku;nombre;categoria;unidad;costo;precio;stock_minimo\nA-1;Bien;Cat;u;1;2;3\nA-2;Mal;Cat;u;uno;2;3";
    const res = await importFile(upload("datos.csv", csv, true));
    expect(res.status).toBe(422);
    expect((await res.json()).errors).toEqual([{ line: 3, message: expect.stringMatching(/Costo/) }]);
    expect(await repo.countProducts()).toBe(0);
  });

  it("rechaza archivos vacíos o muy grandes", async () => {
    expect((await importFile(upload("vacio.xlsx", ""))).status).toBe(422);
    expect((await importFile(upload("grande.csv", new Uint8Array(2 * 1024 * 1024 + 1)))).status).toBe(413);
  });
});

describe("exportar", () => {
  it("descarga un .xlsx con nombre de archivo y un CSV con BOM", async () => {
    await repo.createProduct(product());
    const xlsx = await exportFile(new Request("http://x/api/export?tipo=productos"));
    expect(xlsx.headers.get("Content-Type")).toMatch(/spreadsheetml/);
    expect(xlsx.headers.get("Content-Disposition")).toMatch(/productos-\d{4}-\d{2}-\d{2}\.xlsx/);
    const bytes = new Uint8Array(await xlsx.arrayBuffer());
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]); // un .xlsx es un zip: empieza con "PK"

    const csv = await exportFile(new Request("http://x/api/export?tipo=productos&formato=csv"));
    const raw = new Uint8Array(await csv.arrayBuffer());
    expect([...raw.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // BOM: así Excel lee bien los tildes
    expect(new TextDecoder().decode(raw).startsWith("sku;nombre")).toBe(true);
    expect((await exportFile(new Request("http://x/api/export?tipo=otro"))).status).toBe(400);
  });
});

describe("acceso", () => {
  it("sin sesión, las páginas van al ingreso y la API responde 401", async () => {
    const page = await middleware(new NextRequest("http://x/productos?estado=reponer"));
    expect(page.status).toBe(307);
    expect(page.headers.get("location")).toBe("http://x/login?next=%2Fproductos%3Festado%3Dreponer");
    expect((await middleware(new NextRequest("http://x/api/export"))).status).toBe(401);
  });

  it("con la contraseña correcta entrega una cookie que el middleware acepta", async () => {
    expect((await login(json("/api/login", { password: "mala" }))).status).toBe(401);
    const res = await login(json("/api/login", { password: " demo1234\n" }));
    expect(res.status).toBe(200);
    const cookie = res.headers.get("set-cookie")!.split(";")[0];
    const ok = await middleware(new NextRequest("http://x/", { headers: { cookie } }));
    expect(ok.headers.get("x-middleware-next")).toBe("1");
  });
});
