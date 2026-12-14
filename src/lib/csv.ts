import { stockStatus } from "./stats";
import type { NewProduct, Product } from "./types";
import { newProductInput } from "./validation";

/** Columnas del archivo, en el orden en que se exportan. */
export const CSV_COLUMNS = ["sku", "nombre", "categoria", "unidad", "costo", "precio", "stock_minimo", "stock"] as const;

const quote = (v: string | number) => {
  const s = String(v);
  return /[;"\n\r,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV separado por punto y coma, que es lo que Excel espera en Chile. Lleva BOM para que respete los tildes. */
export function productsToCsv(products: Product[]) {
  const header = [...CSV_COLUMNS, "estado"].join(";");
  const lines = products.map((p) =>
    [p.sku, p.name, p.category, p.unit, p.cost, p.price, p.minStock, p.stock, stockStatus(p)].map(quote).join(";"));
  return "\uFEFF" + [header, ...lines].join("\r\n") + "\r\n";
}

/** Separa un CSV en filas y celdas. Acepta coma o punto y coma, comillas y saltos de línea dentro de comillas. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** "$12.990" → 12990. Devuelve NaN si no hay un entero reconocible. */
export function parseAmount(raw: string | undefined) {
  const s = (raw ?? "").trim().replace(/[$\s]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "");
  return /^\d+$/.test(s) ? Number(s) : NaN;
}

const ALIASES: Record<string, string> = {
  codigo: "sku", producto: "nombre", unidad_de_medida: "unidad", costo_unitario: "costo",
  precio_venta: "precio", precio_de_venta: "precio", minimo: "stock_minimo", stock_min: "stock_minimo",
  stock_actual: "stock", stock_inicial: "stock",
};

/** "Stock mínimo" → "stock_minimo". Acepta algunos nombres alternativos comunes. */
export const normalizeHeader = (h: string) => {
  const key = h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return ALIASES[key] ?? key;
};

export type ImportResult = { rows: NewProduct[]; errors: { line: number; message: string }[] };

/**
 * Convierte el archivo en productos validados. El stock solo se usa para productos nuevos:
 * en los existentes el stock cambia únicamente con movimientos, para no perder la trazabilidad.
 */
export function readProductsCsv(text: string): ImportResult {
  return readProductRows(parseCsv(text));
}

/** Valida filas ya separadas en celdas (vengan de un CSV o de una hoja de Excel). La primera es el encabezado. */
export function readProductRows(rows: string[][]): ImportResult {
  if (rows.length === 0) return { rows: [], errors: [{ line: 1, message: "El archivo está vacío" }] };
  const header = rows[0].map(normalizeHeader);
  const missing = CSV_COLUMNS.filter((c) => c !== "stock" && !header.includes(c));
  if (missing.length) return { rows: [], errors: [{ line: 1, message: `Faltan columnas: ${missing.join(", ")}` }] };
  const col = (r: string[], name: string) => r[header.indexOf(name)];

  const out: ImportResult = { rows: [], errors: [] };
  const seen = new Set<string>();
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const stockRaw = header.includes("stock") ? col(r, "stock")?.trim() : "";
    const parsed = newProductInput.safeParse({
      sku: col(r, "sku") ?? "", name: col(r, "nombre") ?? "", category: col(r, "categoria") ?? "", unit: col(r, "unidad") ?? "",
      cost: parseAmount(col(r, "costo")), price: parseAmount(col(r, "precio")), minStock: parseAmount(col(r, "stock_minimo")),
      initialStock: stockRaw ? parseAmount(stockRaw) : 0,
    });
    if (!parsed.success) {
      out.errors.push({ line, message: parsed.error.issues[0].message });
      return;
    }
    if (seen.has(parsed.data.sku)) {
      out.errors.push({ line, message: `El SKU ${parsed.data.sku} está repetido en el archivo` });
      return;
    }
    seen.add(parsed.data.sku);
    out.rows.push(parsed.data);
  });
  return out;
}
