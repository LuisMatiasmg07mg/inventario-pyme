import { Download, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { getRepository } from "@/lib/db";
import { clp, num, unitLabel } from "@/lib/format";
import { stockStatus } from "@/lib/stats";

export const metadata: Metadata = { title: "Productos" };

type Search = { q?: string; categoria?: string; estado?: string; orden?: string };

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", categoria = "", estado = "", orden = "nombre" } = await searchParams;
  const products = await (await getRepository()).listProducts();
  const categories = [...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b, "es"));
  const query = fold(q.trim());

  const rows = products
    .filter((p) => !query || fold(`${p.name} ${p.sku}`).includes(query))
    .filter((p) => !categoria || p.category === categoria)
    .filter((p) => {
      const s = stockStatus(p);
      return estado === "reponer" ? s !== "ok" : estado === "agotado" ? s === "agotado" : estado === "ok" ? s === "ok" : true;
    })
    .sort((a, b) =>
      orden === "stock" ? a.stock / Math.max(1, a.minStock) - b.stock / Math.max(1, b.minStock)
      : orden === "valor" ? b.stock * b.cost - a.stock * a.cost
      : orden === "margen" ? (b.price - b.cost) / Math.max(1, b.price) - (a.price - a.cost) / Math.max(1, a.price)
      : a.name.localeCompare(b.name, "es"));
  const filtered = q || categoria || estado;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Productos</h1>
          <p>{products.length} productos en el catálogo</p>
        </div>
        <div className="actions">
          <a className="btn btn-secondary" href="/api/export?tipo=productos"><Download size={16} aria-hidden /> Excel</a>
          <Link className="btn btn-primary" href="/productos/nuevo"><Plus size={16} aria-hidden /> Nuevo producto</Link>
        </div>
      </div>

      <section className="card">
        <form className="filters" role="search">
          <div className="field field-grow">
            <label htmlFor="q">Buscar</label>
            <input id="q" name="q" type="search" defaultValue={q} placeholder="Nombre o SKU" />
          </div>
          <div className="field">
            <label htmlFor="categoria">Categoría</label>
            <select id="categoria" name="categoria" defaultValue={categoria}>
              <option value="">Todas</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="estado">Estado</label>
            <select id="estado" name="estado" defaultValue={estado}>
              <option value="">Todos</option>
              <option value="reponer">Para reponer</option>
              <option value="agotado">Agotados</option>
              <option value="ok">Con stock</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="orden">Ordenar por</label>
            <select id="orden" name="orden" defaultValue={orden}>
              <option value="nombre">Nombre</option>
              <option value="stock">Menos stock primero</option>
              <option value="valor">Mayor valor en bodega</option>
              <option value="margen">Mayor margen</option>
            </select>
          </div>
          <button className="btn btn-secondary">Aplicar</button>
          {filtered && <Link className="btn btn-ghost" href="/productos">Limpiar</Link>}
        </form>
        <p className="result-count" aria-live="polite">
          {filtered ? `${rows.length} de ${products.length} productos` : `${rows.length} productos`}
        </p>
        {rows.length === 0 ? (
          <p className="empty"><strong>No hay productos con esos filtros</strong><Link href="/productos" className="row-link">Ver todos los productos</Link></p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Producto</th><th>Categoría</th><th className="num">Stock</th><th>Estado</th>
                  <th className="num">Costo</th><th className="num">Precio</th><th className="num">Margen</th><th className="num">Valor en bodega</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td><Link href={`/productos/${p.id}`} className="row-link">{p.name}</Link><span className="cell-sub mono">{p.sku}</span></td>
                    <td>{p.category}</td>
                    <td className="num"><strong>{num(p.stock)}</strong> <span className="muted small">{unitLabel(p.stock, p.unit)}</span><span className="cell-sub">mín. {num(p.minStock)}</span></td>
                    <td><StatusBadge status={stockStatus(p)} /></td>
                    <td className="num">{clp(p.cost)}</td>
                    <td className="num">{clp(p.price)}</td>
                    <td className="num">{p.price ? `${Math.round(((p.price - p.cost) / p.price) * 100)} %` : "—"}</td>
                    <td className="num">{clp(p.stock * p.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
