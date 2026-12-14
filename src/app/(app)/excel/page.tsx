import { Download, FileDown } from "lucide-react";
import type { Metadata } from "next";
import { ImportForm } from "@/components/ImportForm";

export const metadata: Metadata = { title: "Excel" };

export default function ExcelPage() {
  return (
    <>
      <div className="page-head">
        <div><h1>Excel</h1><p>Carga tu catálogo desde una planilla y descarga los datos para trabajarlos donde quieras.</p></div>
      </div>

      <div className="grid grid-2" style={{ alignItems: "start" }}>
        <section className="card" aria-labelledby="imp-h">
          <div className="card-head"><h2 id="imp-h">Importar productos</h2></div>
          <div className="card-pad form">
            <ol className="steps">
              <li className="card"><b>1</b><strong>Descarga la plantilla</strong><span className="muted small">O usa un Excel exportado desde aquí: tiene las mismas columnas.</span></li>
              <li className="card"><b>2</b><strong>Llénala</strong><span className="muted small">Si un SKU ya existe se actualizan sus datos; si no, se crea.</span></li>
              <li className="card"><b>3</b><strong>Súbela y revisa</strong><span className="muted small">Nada se guarda hasta que confirmes. Si hay errores, te dice en qué fila.</span></li>
            </ol>
            <div><a className="btn btn-secondary" href="/api/export?tipo=plantilla"><FileDown size={16} aria-hidden /> Descargar plantilla</a></div>
            <ImportForm />
          </div>
        </section>

        <section className="card" aria-labelledby="exp-h">
          <div className="card-head"><h2 id="exp-h">Exportar</h2></div>
          <ul className="alerts-list">
            <li>
              <div><strong>Productos y stock</strong><span className="cell-sub">Con estado, valor a costo y una hoja de resumen. Los que hay que reponer aparecen en rojo.</span></div>
              <a className="btn btn-secondary btn-small" href="/api/export?tipo=productos"><Download size={14} aria-hidden /> .xlsx</a>
            </li>
            <li>
              <div><strong>Movimientos de 30 días</strong><span className="cell-sub">Entradas, ventas y ajustes con fecha, monto y nota.</span></div>
              <a className="btn btn-secondary btn-small" href="/api/export?tipo=movimientos&dias=30"><Download size={14} aria-hidden /> .xlsx</a>
            </li>
            <li>
              <div><strong>Movimientos de 90 días</strong><span className="cell-sub">Para el cierre del trimestre o el contador.</span></div>
              <a className="btn btn-secondary btn-small" href="/api/export?tipo=movimientos&dias=90"><Download size={14} aria-hidden /> .xlsx</a>
            </li>
            <li>
              <div><strong>Productos en CSV</strong><span className="cell-sub">Para otros sistemas. Separado por punto y coma.</span></div>
              <a className="btn btn-secondary btn-small" href="/api/export?tipo=productos&formato=csv"><Download size={14} aria-hidden /> .csv</a>
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
