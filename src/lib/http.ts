import { NextResponse } from "next/server";
import type { z } from "zod";
import { DuplicateSkuError, InsufficientStockError, ProductNotFoundError } from "./errors";
import { fieldErrors } from "./validation";

export const invalid = (error: z.ZodError) =>
  NextResponse.json({ error: "Revisa los datos marcados", fields: fieldErrors(error) }, { status: 422 });

/** Traduce los errores del dominio a respuestas HTTP; cualquier otro error sigue su curso. */
export function domainError(err: unknown) {
  if (err instanceof ProductNotFoundError) return NextResponse.json({ error: err.message }, { status: 404 });
  if (err instanceof DuplicateSkuError) return NextResponse.json({ error: err.message, fields: { sku: [err.message] } }, { status: 409 });
  if (err instanceof InsufficientStockError) {
    const message = `No hay stock suficiente: quedan ${err.available}`;
    return NextResponse.json({ error: message, fields: { quantity: [message] } }, { status: 409 });
  }
  throw err;
}
