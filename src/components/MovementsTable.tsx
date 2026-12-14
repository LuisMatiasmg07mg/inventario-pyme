import Link from "next/link";
import { MOVEMENT_LABEL } from "@/lib/business";
import { clp, dateTime, num, unitLabel } from "@/lib/format";
import type { Movement } from "@/lib/types";

export function MovementsTable({ movements, showProduct = true, empty = "Todavía no hay movimientos." }: { movements: Movement[]; showProduct?: boolean; empty?: string }) {
  if (movements.length === 0) return <p className="empty">{empty}</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            {showProduct && <th>Producto</th>}
            <th>Tipo</th>
            <th className="num">Cantidad</th>
            <th className="num">Monto</th>
            <th>Nota</th>
          </tr>
        </thead>
        <tbody>
          {movements.map((m) => (
            <tr key={m.id}>
              <td className="num" style={{ textAlign: "left" }}>{dateTime(m.createdAt)}</td>
              {showProduct && (
                <td><Link href={`/productos/${m.productId}`} className="row-link">{m.productName}</Link><span className="cell-sub mono">{m.sku}</span></td>
              )}
              <td><span className={`type type-${m.type}`}>{MOVEMENT_LABEL[m.type]}</span></td>
              <td className="num">{m.delta > 0 ? "+" : m.delta < 0 ? "−" : ""}{num(Math.abs(m.delta))} <span className="muted small">{unitLabel(m.delta, m.unit)}</span></td>
              <td className="num">{m.type === "ajuste" ? <span className="muted">—</span> : clp(Math.abs(m.delta) * m.unitPrice)}</td>
              <td className="muted small">{m.note || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
