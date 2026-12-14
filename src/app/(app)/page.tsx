import { Download, Plus } from "lucide-react";
import Link from "next/link";
import { HBars } from "@/components/HBars";
import { MovementsTable } from "@/components/MovementsTable";
import { SalesChart } from "@/components/SalesChart";
import { StatusBadge } from "@/components/StatusBadge";
import { getRepository } from "@/lib/db";
import { addDays, clp, localDate, longDay, num, pct, unitLabel } from "@/lib/format";
import { change, dailySales, inventoryValue, salesBetween, stockStatus, suggestedOrder, topSellers, valueByCategory } from "@/lib/stats";

export default async function Dashboard() {
  const repo = await getRepository();
  const [products, movements] = await Promise.all([
    repo.listProducts(),
    repo.listMovements({ since: new Date(Date.now() - 62 * 86_400_000), limit: 20_000 }),
  ]);
  const today = localDate(new Date());
  const current = salesBetween(movements, addDays(today, -29), today);
  const previous = salesBetween(movements, addDays(today, -59), addDays(today, -30));
  const salesChange = change(current.total, previous.total);
  const series = dailySales(movements, 30, today);
  const recent30 = movements.filter((m) => localDate(new Date(m.createdAt)) >= addDays(today, -29));
  const top = topSellers(recent30, 5);
  const categories = valueByCategory(products);
  const reorder = products
    .filter((p) => stockStatus(p) !== "ok")
    .sort((a, b) => a.stock / Math.max(1, a.minStock) - b.stock / Math.max(1, b.minStock));
  const outOfStock = reorder.filter((p) => p.stock === 0).length;
  const units = products.reduce((s, p) => s + p.stock, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Resumen</h1>
          <p className="cap">{longDay(today)} · últimos 30 días</p>
        </div>
        <div className="actions">
          <a className="btn btn-secondary" href="/api/export?tipo=productos"><Download size={16} aria-hidden /> Exportar a Excel</a>
          <Link className="btn btn-primary" href="/movimientos#registrar"><Plus size={16} aria-hidden /> Registrar movimiento</Link>
        </div>
      </div>

      <dl className="kpis">
        <div className="card kpi">
          <dt>Ventas</dt>
          <dd>{clp(current.total)}</dd>
          <span className="sub">
            {salesChange == null ? "Sin período anterior para comparar" : (
              <><span className={salesChange >= 0 ? "delta-up" : "delta-down"}>{pct(salesChange)}</span> vs. los 30 días anteriores</>
            )}
          </span>
        </div>
        <div className="card kpi">
          <dt>Unidades vendidas</dt>
          <dd>{num(current.units)}</dd>
          <span className="sub">en {num(current.count)} ventas registradas</span>
        </div>
        <div className="card kpi">
          <dt>Valor del inventario</dt>
          <dd>{clp(inventoryValue(products))}</dd>
          <span className="sub">a costo · {num(units)} unidades en {products.length} productos</span>
        </div>
        <Link className="card kpi" href="/productos?estado=reponer">
          <dt>Para reponer</dt>
          <dd>{reorder.length}</dd>
          <span className="sub">{outOfStock ? `${outOfStock} agotados · ` : ""}ver productos →</span>
        </Link>
      </dl>

      <div className="grid grid-2">
        <section className="card" aria-labelledby="ventas-h">
          <div className="card-head">
            <h2 id="ventas-h">Ventas por día</h2>
            <span className="muted small hide-touch">Pasa el cursor sobre una barra para ver el detalle</span>
          </div>
          <SalesChart data={series} />
          <details className="table-toggle">
            <summary>Ver como tabla</summary>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Día</th><th className="num">Unidades</th><th className="num">Ventas</th></tr></thead>
                <tbody>
                  {series.map((d) => (
                    <tr key={d.date}><td className="cap">{longDay(d.date)}</td><td className="num">{num(d.units)}</td><td className="num">{clp(d.total)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>

        <section className="card" aria-labelledby="reponer-h">
          <div className="card-head">
            <h2 id="reponer-h">Para reponer</h2>
            <Link href="/productos?estado=reponer">{reorder.length > 5 ? `Ver los ${reorder.length}` : "Ver todos"}</Link>
          </div>
          {reorder.length === 0 ? (
            <p className="empty"><strong>Todo en orden</strong>Ningún producto está bajo su stock mínimo.</p>
          ) : (
            <ul className="alerts-list">
              {reorder.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <div>
                    <Link href={`/productos/${p.id}`} className="row-link">{p.name}</Link>
                    <span className="cell-sub">Quedan {num(p.stock)} de mínimo {num(p.minStock)} · pedir {num(suggestedOrder(p))} {unitLabel(suggestedOrder(p), p.unit)}</span>
                  </div>
                  <StatusBadge status={stockStatus(p)} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="top-h">
          <div className="card-head"><h2 id="top-h">Más vendidos</h2><span className="muted small">últimos 30 días</span></div>
          <HBars label="Productos más vendidos" items={top.map((t) => ({
            key: t.productId, label: t.name, value: t.total, display: clp(t.total), sub: `${num(t.units)} ${unitLabel(t.units, t.unit)}`, href: `/productos/${t.productId}`,
          }))} />
        </section>

        <section className="card" aria-labelledby="cat-h">
          <div className="card-head"><h2 id="cat-h">Inventario por categoría</h2><span className="muted small">valor a costo</span></div>
          <HBars label="Valor del inventario por categoría" items={categories.map((c) => ({
            key: c.category, label: c.category, value: c.value, display: clp(c.value), href: `/productos?categoria=${encodeURIComponent(c.category)}`,
          }))} />
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }} aria-labelledby="mov-h">
        <div className="card-head"><h2 id="mov-h">Últimos movimientos</h2><Link href="/movimientos">Ver historial</Link></div>
        <MovementsTable movements={movements.slice(0, 8)} />
      </section>
    </>
  );
}
