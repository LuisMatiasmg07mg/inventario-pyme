import ExcelJS from "exceljs";
import { BUSINESS, MOVEMENT_LABEL } from "./business";
import { parseCsv, readProductRows, type ImportResult } from "./csv";
import { stockStatus } from "./stats";
import type { Movement, Product } from "./types";

const CLP_FORMAT = '"$"#,##0';
const STATUS_LABEL = { ok: "OK", bajo: "Stock bajo", agotado: "Agotado" } as const;

/** Encabezados de la hoja de productos. Los mismos nombres sirven para importar. */
export const PRODUCT_HEADERS = ["SKU", "Nombre", "Categoría", "Unidad", "Costo", "Precio", "Stock mínimo", "Stock"] as const;

function styleSheet(ws: ExcelJS.Worksheet, widths: number[]) {
  ws.columns.forEach((c, i) => { c.width = widths[i] ?? 14; });
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F6B5C" } };
  header.alignment = { vertical: "middle" };
  header.height = 22;
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
}

function newWorkbook() {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Inventario Pyme";
  wb.created = new Date();
  return wb;
}

/** Excel no guarda zona horaria: se escribe la hora tal como se ve en el negocio. */
function localExcelDate(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS.timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return new Date(Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")));
}

export async function productsWorkbook(products: Product[]) {
  const wb = newWorkbook();
  const ws = wb.addWorksheet("Productos");
  ws.addRow([...PRODUCT_HEADERS, "Estado", "Valor a costo"]);
  products.forEach((p, i) => {
    const r = i + 2;
    ws.addRow([p.sku, p.name, p.category, p.unit, p.cost, p.price, p.minStock, p.stock, STATUS_LABEL[stockStatus(p)],
      { formula: `E${r}*H${r}`, result: p.cost * p.stock }]);
  });
  const last = products.length + 1;
  for (const col of ["E", "F", "J"]) ws.getColumn(col).numFmt = CLP_FORMAT;
  for (const col of ["G", "H"]) ws.getColumn(col).numFmt = "#,##0";
  styleSheet(ws, [12, 38, 15, 10, 12, 12, 13, 10, 12, 15]);
  // Resalta en el Excel los productos que hay que reponer.
  ws.addConditionalFormatting({
    ref: `A2:J${last}`,
    rules: [{ type: "expression", priority: 1, formulae: ["$H2<=$G2"], style: { font: { color: { argb: "FFB42318" } } } }],
  });

  // Los totales van en otra hoja, para que la hoja Productos se pueda volver a importar tal cual.
  const summary = wb.addWorksheet("Resumen");
  summary.addRows([
    [BUSINESS.name, ""],
    ["Exportado el", localExcelDate(new Date().toISOString())],
    ["Productos", { formula: `COUNTA(Productos!A2:A${last})`, result: products.length }],
    ["Unidades en bodega", { formula: `SUM(Productos!H2:H${last})`, result: products.reduce((s, p) => s + p.stock, 0) }],
    ["Valor del inventario a costo", { formula: `SUM(Productos!J2:J${last})`, result: products.reduce((s, p) => s + p.stock * p.cost, 0) }],
    ["Productos para reponer", { formula: `COUNTIF(Productos!I2:I${last},"<>OK")`, result: products.filter((p) => stockStatus(p) !== "ok").length }],
  ]);
  summary.getRow(1).font = { bold: true, size: 13 };
  summary.getCell("B2").numFmt = "dd-mm-yyyy hh:mm";
  summary.getCell("B5").numFmt = CLP_FORMAT;
  summary.getColumn(1).width = 30;
  summary.getColumn(2).width = 18;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function movementsWorkbook(movements: Movement[]) {
  const wb = newWorkbook();
  const ws = wb.addWorksheet("Movimientos");
  ws.addRow(["Fecha", "SKU", "Producto", "Tipo", "Cantidad", "Precio unitario", "Total", "Nota"]);
  for (const m of movements) {
    ws.addRow([localExcelDate(m.createdAt), m.sku, m.productName, MOVEMENT_LABEL[m.type], m.delta, m.unitPrice, Math.abs(m.delta) * m.unitPrice, m.note]);
  }
  ws.getColumn(1).numFmt = "dd-mm-yyyy hh:mm";
  ws.getColumn(5).numFmt = "+#,##0;-#,##0;0";
  for (const col of [6, 7]) ws.getColumn(col).numFmt = CLP_FORMAT;
  styleSheet(ws, [17, 12, 38, 10, 11, 15, 14, 34]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Plantilla para llenar: encabezados, dos filas de ejemplo y una hoja con instrucciones. */
export async function templateWorkbook() {
  const wb = newWorkbook();
  const ws = wb.addWorksheet("Productos");
  ws.addRow([...PRODUCT_HEADERS]);
  ws.addRow(["HER-101", "Serrucho 20\"", "Herramientas", "unidad", 6500, 10990, 4, 12]);
  ws.addRow(["FIJ-101", "Tornillo madera 8x1 1/2\" (caja 100)", "Fijaciones", "caja", 1800, 3190, 10, 40]);
  for (const col of ["E", "F"]) ws.getColumn(col).numFmt = CLP_FORMAT;
  styleSheet(ws, [12, 38, 15, 10, 12, 12, 13, 10]);

  const help = wb.addWorksheet("Instrucciones");
  help.getColumn(1).width = 100;
  [
    "Cómo llenar la hoja Productos",
    "",
    "• Una fila por producto. No cambies los nombres de las columnas.",
    "• SKU: código único del producto (letras, números y guiones). Si el SKU ya existe, se actualizan sus datos.",
    "• Costo y Precio: en pesos, sin decimales. Puedes escribir 12990 o $12.990.",
    "• Stock mínimo: bajo este nivel el producto aparece en las alertas de reposición.",
    "• Stock: solo se usa para productos nuevos. El stock de un producto existente cambia únicamente con movimientos,",
    "  para que siempre quede registro de cada entrada y salida.",
    "• Antes de guardar, el sistema te muestra qué se va a crear y actualizar, y las filas con errores.",
  ].forEach((line, i) => { const row = help.addRow([line]); if (i === 0) row.font = { bold: true, size: 13 }; });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const cellText = (v: ExcelJS.CellValue): string => {
  if (v == null) return "";
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (typeof v === "string") return v;
  if (v instanceof Date) return v.toISOString();
  if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
  if ("richText" in v) return v.richText.map((t) => t.text).join("");
  if ("text" in v) return String(v.text);
  return "";
};

/** Lee la primera hoja de un .xlsx como filas de texto. */
export async function xlsxRows(data: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(data);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let c = 1; c <= ws.columnCount; c++) cells.push(cellText(row.getCell(c).value).trim());
    if (cells.some((c) => c !== "")) rows.push(cells);
  });
  return rows;
}

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/** Lee un archivo subido (.xlsx o .csv) y valida sus productos. */
export async function readProductsFile(name: string, data: ArrayBuffer): Promise<ImportResult> {
  const lower = name.toLowerCase();
  if (lower.endsWith(".csv")) return readProductRows(parseCsv(new TextDecoder().decode(data)));
  if (lower.endsWith(".xlsx")) {
    try {
      return readProductRows(await xlsxRows(data));
    } catch {
      return { rows: [], errors: [{ line: 1, message: "No se pudo leer el archivo. ¿Es un Excel .xlsx válido?" }] };
    }
  }
  return { rows: [], errors: [{ line: 1, message: "Formato no soportado: sube un archivo .xlsx o .csv" }] };
}
