import { productsToCsv } from "@/lib/csv";
import { getRepository } from "@/lib/db";
import { localDate } from "@/lib/format";
import { movementsWorkbook, productsWorkbook, templateWorkbook } from "@/lib/spreadsheet";

export const runtime = "nodejs";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const file = (body: BodyInit, type: string, name: string) =>
  new Response(body, { headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" } });

/** GET /api/export?tipo=productos|movimientos|plantilla&formato=xlsx|csv */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const tipo = params.get("tipo") ?? "productos";
  const today = localDate(new Date());
  if (tipo === "plantilla") return file(new Uint8Array(await templateWorkbook()), XLSX, "plantilla-productos.xlsx");

  const repo = await getRepository();
  if (tipo === "movimientos") {
    const days = Math.min(Math.max(Number(params.get("dias")) || 90, 1), 365);
    const movements = await repo.listMovements({ since: new Date(Date.now() - days * 86_400_000), limit: 20_000 });
    return file(new Uint8Array(await movementsWorkbook(movements)), XLSX, `movimientos-${today}.xlsx`);
  }
  if (tipo !== "productos") return Response.json({ error: "Tipo no válido" }, { status: 400 });

  const products = await repo.listProducts();
  if (params.get("formato") === "csv") return file(productsToCsv(products), "text/csv; charset=utf-8", `productos-${today}.csv`);
  return file(new Uint8Array(await productsWorkbook(products)), XLSX, `productos-${today}.xlsx`);
}
