import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db";
import { buildSeed } from "@/lib/seed";

/** Vuelve a cargar los datos de ejemplo. Útil en la demo pública después de que alguien la pruebe. */
export async function POST() {
  await (await getRepository()).reset(buildSeed());
  return NextResponse.json({ ok: true });
}
