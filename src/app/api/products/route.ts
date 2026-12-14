import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db";
import { domainError, invalid } from "@/lib/http";
import { newProductInput } from "@/lib/validation";

export async function GET() {
  return NextResponse.json(await (await getRepository()).listProducts());
}

export async function POST(req: Request) {
  const parsed = newProductInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  try {
    return NextResponse.json(await (await getRepository()).createProduct(parsed.data), { status: 201 });
  } catch (err) {
    return domainError(err);
  }
}
