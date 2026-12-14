import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { readProductRows } from "@/lib/csv";
import { movementsWorkbook, productsWorkbook, readProductsFile, templateWorkbook, xlsxRows } from "@/lib/spreadsheet";
import type { Product } from "@/lib/types";
import { movement } from "./helpers";

const toArrayBuffer = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

const products: Product[] = [
  { id: "1", sku: "HER-001", name: "Martillo", category: "Herramientas", unit: "unidad", cost: 5200, price: 8990, minStock: 5, stock: 3, updatedAt: "" },
  { id: "2", sku: "ELE-002", name: "Cable 1,5 mm", category: "Electricidad", unit: "metro", cost: 290, price: 590, minStock: 100, stock: 600, updatedAt: "" },
];

describe("Excel de productos", () => {
  it("se puede volver a importar sin tocarlo", async () => {
    const rows = await xlsxRows(toArrayBuffer(await productsWorkbook(products)));
    expect(rows[0].slice(0, 8)).toEqual(["SKU", "Nombre", "Categoría", "Unidad", "Costo", "Precio", "Stock mínimo", "Stock"]);
    const { rows: parsed, errors } = readProductRows(rows);
    expect(errors).toEqual([]);
    expect(parsed.map((p) => [p.sku, p.cost, p.price, p.minStock, p.initialStock])).toEqual([["HER-001", 5200, 8990, 5, 3], ["ELE-002", 290, 590, 100, 600]]);
  });

  it("incluye estado, fórmulas de valor y una hoja de resumen", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(toArrayBuffer(await productsWorkbook(products)));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Productos", "Resumen"]);
    const ws = wb.getWorksheet("Productos")!;
    expect(ws.getCell("I2").value).toBe("Stock bajo");
    expect(ws.getCell("J2").value).toMatchObject({ formula: "E2*H2", result: 15600 });
    expect(ws.getCell("E2").numFmt).toBe('"$"#,##0');
    const summary = wb.getWorksheet("Resumen")!;
    expect(summary.getCell("B5").value).toMatchObject({ result: 15600 + 174000 });
    expect(summary.getCell("B6").value).toMatchObject({ result: 1 });
  });
});

describe("plantilla", () => {
  it("trae ejemplos válidos e instrucciones", async () => {
    const buf = toArrayBuffer(await templateWorkbook());
    const { rows, errors } = await readProductsFile("plantilla.xlsx", buf);
    expect(errors).toEqual([]);
    expect(rows).toHaveLength(2);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    expect(wb.getWorksheet("Instrucciones")).toBeDefined();
  });
});

describe("Excel de movimientos", () => {
  it("escribe la fecha en hora de Santiago y el total de cada movimiento", async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(toArrayBuffer(await movementsWorkbook([movement({ createdAt: "2026-03-10T15:30:00.000Z", delta: -3, unitPrice: 1990, note: "Boleta 1" })])));
    const row = wb.worksheets[0].getRow(2);
    expect((row.getCell(1).value as Date).toISOString()).toBe("2026-03-10T12:30:00.000Z");
    expect(row.getCell(4).value).toBe("Salida");
    expect(row.getCell(5).value).toBe(-3);
    expect(row.getCell(7).value).toBe(5970);
  });
});

describe("readProductsFile", () => {
  it("acepta CSV y rechaza otros formatos o archivos dañados", async () => {
    const csv = new TextEncoder().encode("sku;nombre;categoria;unidad;costo;precio;stock_minimo\nA-1;Lija;Cat;u;1;2;3").buffer as ArrayBuffer;
    expect((await readProductsFile("datos.CSV", csv)).rows).toHaveLength(1);
    expect((await readProductsFile("foto.pdf", csv)).errors[0].message).toMatch(/xlsx o \.csv/);
    expect((await readProductsFile("roto.xlsx", csv)).errors[0].message).toMatch(/No se pudo leer/);
  });
});
