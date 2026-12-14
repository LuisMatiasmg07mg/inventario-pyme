"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CATEGORIES } from "@/lib/business";
import type { Product } from "@/lib/types";

type Errors = Record<string, string[] | undefined>;
const UNITS = ["unidad", "caja", "bolsa", "kg", "metro", "litro", "galón", "par"];

export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const editing = !!product;
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [cost, setCost] = useState(product?.cost.toString() ?? "");
  const [price, setPrice] = useState(product?.price.toString() ?? "");

  const margin = Number(price) > 0 && cost !== "" ? Math.round(((Number(price) - Number(cost)) / Number(price)) * 100) : null;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const int = (k: string) => (f.get(k) === "" ? NaN : Number(f.get(k)));
    const body = {
      sku: f.get("sku"), name: f.get("name"), category: f.get("category"), unit: f.get("unit"),
      cost: int("cost"), price: int("price"), minStock: int("minStock"),
      ...(editing ? {} : { initialStock: f.get("initialStock") === "" ? 0 : int("initialStock") }),
    };
    setSaving(true);
    setMessage("");
    const res = await fetch(editing ? `/api/products/${product.id}` : "/api/products", {
      method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setErrors(data.fields ?? {});
      setMessage(data.error ?? "No se pudo guardar");
      return;
    }
    setErrors({});
    if (editing) { setMessage("Cambios guardados"); router.refresh(); }
    else router.push(`/productos/${data.id}`);
  }

  const err = (k: string) => errors[k]?.[0];
  const field = (k: string) => ({ id: k, name: k, "aria-invalid": err(k) ? true : undefined, "aria-describedby": err(k) ? `${k}-err` : undefined });
  const Err = ({ k }: { k: string }) => (err(k) ? <p id={`${k}-err`} className="error">{err(k)}</p> : null);

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <div className="field span-2">
          <label htmlFor="name">Nombre</label>
          <input {...field("name")} defaultValue={product?.name} required maxLength={80} placeholder="Ej: Taladro percutor 650 W" />
          <Err k="name" />
        </div>
        <div className="field">
          <label htmlFor="sku">SKU</label>
          <input {...field("sku")} defaultValue={product?.sku} required className="mono" style={{ textTransform: "uppercase" }} placeholder="HER-010" autoCapitalize="characters" />
          <Err k="sku" />
        </div>
        <div className="field">
          <label htmlFor="category">Categoría</label>
          <input {...field("category")} list="categories" defaultValue={product?.category} required placeholder="Elige o escribe una nueva" />
          <datalist id="categories">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
          <Err k="category" />
        </div>
        <div className="field">
          <label htmlFor="cost">Costo de compra</label>
          <div className="prefix"><span>$</span><input {...field("cost")} type="number" inputMode="numeric" min={0} step={1} value={cost} onChange={(e) => setCost(e.target.value)} required /></div>
          <Err k="cost" />
        </div>
        <div className="field">
          <label htmlFor="price">Precio de venta</label>
          <div className="prefix"><span>$</span><input {...field("price")} type="number" inputMode="numeric" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} required /></div>
          {margin != null && !err("price") && <p className={margin < 0 ? "error" : "hint"}>Margen: {margin} %{margin < 0 ? " (vendes bajo el costo)" : ""}</p>}
          <Err k="price" />
        </div>
        <div className="field">
          <label htmlFor="unit">Unidad</label>
          <input {...field("unit")} list="units" defaultValue={product?.unit ?? "unidad"} required />
          <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
          <Err k="unit" />
        </div>
        <div className="field">
          <label htmlFor="minStock">Stock mínimo</label>
          <input {...field("minStock")} type="number" inputMode="numeric" min={0} step={1} defaultValue={product?.minStock ?? 5} required />
          <p className="hint">Bajo este nivel aparece en “Para reponer”.</p>
          <Err k="minStock" />
        </div>
        {!editing && (
          <div className="field">
            <label htmlFor="initialStock">Stock inicial</label>
            <input {...field("initialStock")} type="number" inputMode="numeric" min={0} step={1} defaultValue={0} />
            <p className="hint">Queda registrado como una entrada.</p>
            <Err k="initialStock" />
          </div>
        )}
      </div>
      {message && <p role="status" className={`alert ${Object.keys(errors).length || !message.startsWith("Cambios") ? "alert-error" : "alert-ok"}`}>{message}</p>}
      <div className="actions">
        <button className="btn btn-primary" disabled={saving}>{saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear producto"}</button>
      </div>
    </form>
  );
}
