import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MovementForm } from "@/components/MovementForm";
import { MovementsTable } from "@/components/MovementsTable";
import { ProductForm } from "@/components/ProductForm";
import { StatusBadge } from "@/components/StatusBadge";
import { getRepository } from "@/lib/db";
import { clp, num, unitLabel } from "@/lib/format";
import { stockStatus, suggestedOrder } from "@/lib/stats";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await (await getRepository()).getProduct((await params).id);
  return { title: product?.name ?? "Producto" };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const repo = await getRepository();
  const product = await repo.getProduct(id);
  if (!product) notFound();
  const movements = await repo.listMovements({ productId: id, limit: 100 });
  const status = stockStatus(product);
  const since = Date.now() - 30 * 86_400_000;
  const sold30 = movements.filter((m) => m.type === "salida" && new Date(m.createdAt).getTime() >= since).reduce((s, m) => s - m.delta, 0);

  return (
    <>
      <Link href="/productos" className="crumb"><ChevronLeft size={16} aria-hidden /> Productos</Link>
      <section className="card" style={{ marginBottom: 16 }}>
        <div className="card-pad">
          <div className="product-title">
            <h1 style={{ fontSize: "clamp(1.4rem, 2.2vw, 1.75rem)" }}>{product.name}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="muted"><span className="mono">{product.sku}</span> · {product.category}
            {status !== "ok" && <> · <strong style={{ color: "var(--ink)" }}>Sugerido pedir {num(suggestedOrder(product))} {unitLabel(suggestedOrder(product), product.unit)}</strong></>}
          </p>
        </div>
        <dl className="facts">
          <div><dt>Stock</dt><dd>{num(product.stock)} <span className="muted small">{unitLabel(product.stock, product.unit)}</span></dd></div>
          <div><dt>Stock mínimo</dt><dd>{num(product.minStock)}</dd></div>
          <div><dt>Vendidos en 30 días</dt><dd>{num(sold30)}</dd></div>
          <div><dt>Valor en bodega</dt><dd>{clp(product.stock * product.cost)}</dd></div>
        </dl>
      </section>

      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card" aria-labelledby="hist-h">
          <div className="card-head"><h2 id="hist-h">Historial de movimientos</h2><span className="muted small">últimos 100</span></div>
          <MovementsTable movements={movements} showProduct={false} />
        </section>
        <div className="grid">
          <section className="card" id="registrar" aria-labelledby="reg-h">
            <div className="card-head"><h2 id="reg-h">Registrar movimiento</h2></div>
            <div className="card-pad"><MovementForm products={[product]} productId={product.id} /></div>
          </section>
          <section className="card" aria-labelledby="edit-h">
            <div className="card-head"><h2 id="edit-h">Datos del producto</h2></div>
            <div className="card-pad"><ProductForm product={product} /></div>
          </section>
        </div>
      </div>
    </>
  );
}
