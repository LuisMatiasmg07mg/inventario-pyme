import { describe, expect, it } from "vitest";
import { normalizeHeader, parseAmount, parseCsv, productsToCsv, readProductsCsv } from "@/lib/csv";
import type { Product } from "@/lib/types";

describe("parseCsv", () => {
  it("detecta punto y coma o coma, y respeta comillas", () => {
    expect(parseCsv('a;b\n1;"x;y"\n')).toEqual([["a", "b"], ["1", "x;y"]]);
    expect(parseCsv('a,b\r\n"di ""hola""",2')).toEqual([["a", "b"], ['di "hola"', "2"]]);
    expect(parseCsv('a;b\n"línea\nnueva";2')).toEqual([["a", "b"], ["línea\nnueva", "2"]]);
  });

  it("ignora el BOM y las filas vacías", () => {
    expect(parseCsv("﻿sku;nombre\n\n;\nA;B\n")).toEqual([["sku", "nombre"], ["A", "B"]]);
  });
});

describe("parseAmount", () => {
  it("entiende montos chilenos", () => {
    expect(parseAmount("12990")).toBe(12990);
    expect(parseAmount("$12.990")).toBe(12990);
    expect(parseAmount("1.234.567")).toBe(1234567);
    expect(parseAmount(" 0 ")).toBe(0);
  });

  it("rechaza decimales, negativos y texto", () => {
    for (const v of ["12,5", "-3", "abc", "", undefined]) expect(parseAmount(v)).toBeNaN();
  });
});

describe("encabezados", () => {
  it("normaliza tildes, mayúsculas y sinónimos", () => {
    expect(normalizeHeader("Stock mínimo")).toBe("stock_minimo");
    expect(normalizeHeader(" Categoría ")).toBe("categoria");
    expect(normalizeHeader("Código")).toBe("sku");
    expect(normalizeHeader("Precio de venta")).toBe("precio");
  });
});

describe("readProductsCsv", () => {
  const header = "SKU;Nombre;Categoría;Unidad;Costo;Precio;Stock mínimo;Stock";

  it("lee productos válidos y normaliza el SKU", () => {
    const { rows, errors } = readProductsCsv(`${header}\nher-9;Serrucho;Herramientas;unidad;$6.500;10990;4;12`);
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ sku: "HER-9", name: "Serrucho", category: "Herramientas", unit: "unidad", cost: 6500, price: 10990, minStock: 4, initialStock: 12 }]);
  });

  it("informa cada fila con error con su número de línea", () => {
    const { rows, errors } = readProductsCsv([
      header,
      "A-1;Bueno;Cat;unidad;100;200;1;0",
      "A-2;;Cat;unidad;100;200;1;0",
      "A-3;Precio malo;Cat;unidad;100;doce;1;0",
      "A-1;Repetido;Cat;unidad;100;200;1;0",
    ].join("\n"));
    expect(rows.map((r) => r.sku)).toEqual(["A-1"]);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5]);
    expect(errors[0].message).toMatch(/nombre/i);
    expect(errors[1].message).toMatch(/precio/i);
    expect(errors[2].message).toMatch(/repetido/i);
  });

  it("avisa si faltan columnas", () => {
    const { errors } = readProductsCsv("sku;nombre\nA;B");
    expect(errors[0].message).toMatch(/Faltan columnas: categoria, unidad, costo, precio, stock_minimo/);
  });

  it("la columna stock es opcional", () => {
    const { rows } = readProductsCsv("sku,nombre,categoria,unidad,costo,precio,stock_minimo\nB-1,Algo,Cat,kg,1,2,3");
    expect(rows[0].initialStock).toBe(0);
  });

  it("lo exportado se vuelve a importar igual", () => {
    const p: Product = { id: "x", sku: "Q-1", name: 'Tubo 1/2" ; con "comillas"', category: "Gasfitería", unit: "metro", cost: 990, price: 1990, minStock: 10, stock: 7, updatedAt: "" };
    const { rows, errors } = readProductsCsv(productsToCsv([p]));
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ sku: "Q-1", name: p.name, category: "Gasfitería", cost: 990, price: 1990, minStock: 10, initialStock: 7 });
  });
});
