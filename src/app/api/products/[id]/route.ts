import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db";
import { domainError, invalid } from "@/lib/http";
import { productFields } from "@/lib/validation";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const parsed = productFields.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  try {
    const product = await (await getRepository()).updateProduct(id, parsed.data);
    return product ? NextResponse.json(product) : NextResponse.json({ error: "El producto no existe" }, { status: 404 });
  } catch (err) {
    return domainError(err);
  }
}
