export class ProductNotFoundError extends Error {
  constructor() { super("El producto no existe"); }
}

export class InsufficientStockError extends Error {
  constructor(public available: number) { super(`Stock insuficiente: quedan ${available}`); }
}

export class DuplicateSkuError extends Error {
  constructor(public sku: string) { super(`Ya existe un producto con el SKU ${sku}`); }
}
