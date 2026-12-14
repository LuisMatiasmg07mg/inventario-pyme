import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MovementForm } from "@/components/MovementForm";
import { MovementsTable } from "@/components/MovementsTable";
import { getRepository } from "@/lib/db";
import { clp, num } from "@/lib/format";
import type { MovementType } from "@/lib/types";

export const metadata: Metadata = { title: "Movimientos" };

const RANGES = [7, 30, 90];
const LIMIT = 300;

export default async function MovementsPage({ searchParams }: { searchParams: Promise<{ tipo?: string; dias?: string }> }) {
  const { tipo = "", dias = "30" } = await searchParams;
  const days = RANGES.includes(Number(dias)) ? Number(dias) : 30;
  const type = (["entrada", "salida", "ajuste"] as const).includes(tipo as MovementType) ? (tipo as MovementType) : undefined;
  const repo = await getRepository();
  const [products, movements] = await Promise.all([
    repo.listProducts(),
    repo.listMovements({ type, since: new Date(Date.now() - days * 86_400_000), limit: 5000 }),
  ]);
  const sales = movements.filter((m) => m.type === "salida").reduce((s, m) => s - m.delta * m.unitPrice, 0);
  const received = movements.filter((m) => m.type === "entrada").reduce((s, m) => s + m.delta * m.unitPrice, 0);

  return (
    <>
      <div className="page-head">
        <div><h1>Movimientos</h1><p>Cada entrada, salida y ajuste de stock queda registrado.</p></div>
        <a className="btn btn-secondary" href={`/api/export?tipo=movimientos&dias=${days}`}><Download size={16} aria-hidden /> Excel de {days} días</a>
      </div>
      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card">
          <form className="filters">
            <div className="field">
              <label htmlFor="tipo">Tipo</label>
              <select id="tipo" name="tipo" defaultValue={tipo}>
                <option value="">Todos</option><option value="salida">Salidas</option><option value="entrada">Entradas</option><option value="ajuste">Ajustes</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="dias">Período</label>
              <select id="dias" name="dias" defaultValue={String(days)}>
                {RANGES.map((r) => <option key={r} value={r}>Últimos {r} días</option>)}
              </select>
            </div>
            <button className="btn btn-secondary">Aplicar</button>
            {(tipo || dias !== "30") && <Link className="btn btn-ghost" href="/movimientos">Limpiar</Link>}
          </form>
          <p className="result-count num">
            {num(movements.length)} movimientos
            {!type || type === "salida" ? ` · ventas ${clp(sales)}` : ""}
            {!type || type === "entrada" ? ` · compras ${clp(received)}` : ""}
            {movements.length > LIMIT ? ` · se muestran los ${LIMIT} más recientes` : ""}
          </p>
          <MovementsTable movements={movements.slice(0, LIMIT)} empty="No hay movimientos con esos filtros." />
        </section>
        <section className="card" id="registrar" aria-labelledby="reg-h" data-sticky>
          <div className="card-head"><h2 id="reg-h">Registrar movimiento</h2></div>
          <div className="card-pad"><MovementForm products={products} /></div>
        </section>
      </div>
    </>
  );
}
