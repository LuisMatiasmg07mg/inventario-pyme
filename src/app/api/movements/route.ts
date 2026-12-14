import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db";
import { domainError, invalid } from "@/lib/http";
import { movementInput } from "@/lib/validation";

export async function POST(req: Request) {
  const parsed = movementInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);
  try {
    return NextResponse.json(await (await getRepository()).recordMovement(parsed.data), { status: 201 });
  } catch (err) {
    return domainError(err);
  }
}
