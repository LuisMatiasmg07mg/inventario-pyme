"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { clp, num, unitLabel } from "@/lib/format";
import type { MovementType, Product } from "@/lib/types";

type Option = Pick<Product, "id" | "name" | "sku" | "stock" | "unit" | "price" | "cost">;

const TYPES: { value: MovementType; label: string; qty: string; hint: string }[] = [
  { value: "salida", label: "Salida", qty: "Cantidad vendida", hint: "Una venta o un retiro de bodega." },
  { value: "entrada", label: "Entrada", qty: "Cantidad recibida", hint: "Mercadería que llega del proveedor." },
  { value: "ajuste", label: "Ajuste", qty: "Stock contado", hint: "Escribe lo que contaste en bodega: la diferencia queda registrada." },
];

export function MovementForm({ products, productId }: { products: Option[]; productId?: string }) {
  const router = useRouter();
  const id = useId();
  const [selected, setSelected] = useState(productId ?? "");
  const [type, setType] = useState<MovementType>("salida");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const product = products.find((p) => p.id === selected);
  const current = TYPES.find((t) => t.value === type)!;
  const q = quantity === "" ? null : Number(quantity);
  const after = product && q != null && Number.isInteger(q) && q >= 0
    ? type === "entrada" ? product.stock + q : type === "salida" ? product.stock - q : q
    : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setResult(null);
    const res = await fetch("/api/movements", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: selected, type, quantity: quantity === "" ? NaN : Number(quantity), note }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setErrors(data.fields ?? {});
      setResult({ ok: false, text: data.error ?? "No se pudo registrar" });
      return;
    }
    setErrors({});
    setQuantity("");
    setNote("");
    setResult({ ok: true, text: `Listo: ${data.product.name} queda con ${num(data.product.stock)} ${unitLabel(data.product.stock, data.product.unit)}.` });
    router.refresh();
  }

  const err = (k: string) => errors[k]?.[0];

  return (
    <form className="form" onSubmit={submit} noValidate>
      {!productId && (
        <div className="field">
          <label htmlFor={`${id}-p`}>Producto</label>
          <select id={`${id}-p`} value={selected} onChange={(e) => { setSelected(e.target.value); setErrors({}); }}
                  aria-invalid={err("productId") ? true : undefined}>
            <option value="">Elige un producto…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku} ({num(p.stock)} {unitLabel(p.stock, p.unit)})</option>)}
          </select>
          {err("productId") && <p className="error">{err("productId")}</p>}
        </div>
      )}
      <div className="field">
        <span className="label" id={`${id}-t`}>Tipo</span>
        <div className="segmented" role="radiogroup" aria-labelledby={`${id}-t`}>
          {TYPES.map((t) => (
            <button key={t.value} type="button" role="radio" aria-checked={type === t.value}
                    tabIndex={type === t.value ? 0 : -1}
                    onClick={() => { setType(t.value); setErrors({}); }}
                    onKeyDown={(e) => {
                      if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
                      e.preventDefault();
                      const i = TYPES.findIndex((x) => x.value === type);
                      const next = TYPES[(i + (e.key === "ArrowRight" ? 1 : TYPES.length - 1)) % TYPES.length];
                      setType(next.value);
                      (e.currentTarget.parentElement?.querySelector(`[data-v="${next.value}"]`) as HTMLElement | null)?.focus();
                    }}
                    data-v={t.value}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="hint">{current.hint}</p>
      </div>
      <div className="field">
        <label htmlFor={`${id}-q`}>{current.qty}{product ? ` (${product.unit})` : ""}</label>
        <input id={`${id}-q`} type="number" inputMode="numeric" min={0} step={1} value={quantity}
               onChange={(e) => { setQuantity(e.target.value); setErrors({}); }}
               aria-invalid={err("quantity") ? true : undefined} aria-describedby={err("quantity") ? `${id}-qe` : undefined} />
        {err("quantity") && <p id={`${id}-qe`} className="error">{err("quantity")}</p>}
      </div>
      {product && (
        <p className="preview-line num" aria-live="polite">
          <span>Stock: {num(product.stock)} → <strong style={{ color: after != null && after < 0 ? "var(--danger)" : undefined }}>{after == null ? "…" : num(after)}</strong></span>
          {type === "salida" && q ? <span>{clp(q * product.price)}</span> : type === "entrada" && q ? <span className="muted">costo {clp(q * product.cost)}</span> : null}
        </p>
      )}
      <div className="field">
        <label htmlFor={`${id}-n`}>Nota <span className="muted">(opcional)</span></label>
        <input id={`${id}-n`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200}
               placeholder={type === "entrada" ? "Ej: Factura 1234, proveedor" : type === "ajuste" ? "Ej: Inventario mensual" : "Ej: Boleta 5678"} />
      </div>
      {result && <p role="status" className={`alert ${result.ok ? "alert-ok" : "alert-error"}`}>{result.text}</p>}
      <button className="btn btn-primary" disabled={saving || !selected}>{saving ? "Registrando…" : `Registrar ${current.label.toLowerCase()}`}</button>
    </form>
  );
}
