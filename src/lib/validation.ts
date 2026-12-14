import { z } from "zod";

const money = (label: string) =>
  z.number({ error: `${label} no válido` }).int(`${label} debe ser un número entero`).min(0, `${label} no puede ser negativo`).max(100_000_000, `${label} demasiado alto`);

export const productFields = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, "SKU de 2 a 20 caracteres: letras, números y guiones"),
  name: z.string().trim().min(2, "Escribe el nombre").max(80, "Máximo 80 caracteres"),
  category: z.string().trim().min(2, "Elige o escribe una categoría").max(40, "Máximo 40 caracteres"),
  unit: z.string().trim().min(1, "Indica la unidad").max(20, "Máximo 20 caracteres"),
  cost: money("Costo"),
  price: money("Precio"),
  minStock: z.number({ error: "Stock mínimo no válido" }).int("Debe ser entero").min(0, "No puede ser negativo").max(1_000_000),
});

export const newProductInput = productFields.extend({
  initialStock: z.number({ error: "Stock inicial no válido" }).int("Debe ser entero").min(0, "No puede ser negativo").max(1_000_000).default(0),
});

export const movementInput = z
  .object({
    productId: z.string().min(1, "Elige un producto"),
    type: z.enum(["entrada", "salida", "ajuste"], { error: "Tipo no válido" }),
    quantity: z.number({ error: "Cantidad no válida" }).int("Debe ser un número entero").min(0, "No puede ser negativa").max(1_000_000),
    note: z.string().trim().max(200, "Máximo 200 caracteres").default(""),
  })
  .refine((m) => m.type === "ajuste" || m.quantity > 0, { path: ["quantity"], message: "La cantidad debe ser mayor que 0" });

export const fieldErrors = (error: z.ZodError) => z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
