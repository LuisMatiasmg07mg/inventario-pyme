import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db";
import { MAX_UPLOAD_BYTES, readProductsFile } from "@/lib/spreadsheet";

export const runtime = "nodejs";

/**
 * POST multipart con `file` (.xlsx o .csv).
 * Sin `confirmar` solo revisa el archivo y dice qué pasaría; con `confirmar=1` guarda, todo o nada.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const upload = form?.get("file");
  if (!(upload instanceof File) || upload.size === 0) return NextResponse.json({ error: "Elige un archivo" }, { status: 422 });
  if (upload.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "El archivo pesa más de 2 MB" }, { status: 413 });

  const { rows, errors } = await readProductsFile(upload.name, await upload.arrayBuffer());
  const repo = await getRepository();
  const existing = new Set((await repo.listProducts()).map((p) => p.sku));
  const preview = {
    file: upload.name,
    errors,
    create: rows.filter((r) => !existing.has(r.sku)).map((r) => ({ sku: r.sku, name: r.name, stock: r.initialStock })),
    update: rows.filter((r) => existing.has(r.sku)).map((r) => ({ sku: r.sku, name: r.name })),
  };

  if (form?.get("confirmar") !== "1") return NextResponse.json(preview);
  if (errors.length) return NextResponse.json({ ...preview, error: "Corrige las filas con errores antes de importar" }, { status: 422 });
  if (rows.length === 0) return NextResponse.json({ ...preview, error: "El archivo no tiene productos" }, { status: 422 });
  return NextResponse.json({ ...preview, saved: await repo.importProducts(rows) });
}
