"use client";

import { useEffect, useRef, useState } from "react";
import { clp, longDay, num, shortDay } from "@/lib/format";
import type { DayTotal } from "@/lib/stats";

const W = 720;
const H = 260;
const PAD = { top: 12, right: 4, bottom: 26, left: 52 };

/** Redondea el máximo del eje a un número "lindo" (1, 2, 2.5 o 5 por potencia de 10). */
function niceMax(value: number) {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= value / 4)! * pow;
  return Math.ceil(value / step) * step;
}

const compact = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toLocaleString("es-CL", { maximumFractionDigits: 1 })} M` : n >= 1000 ? `$${Math.round(n / 1000)} mil` : `$${n}`);

/** Barra con las esquinas superiores redondeadas y la base recta sobre el eje. */
function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function SalesChart({ data }: { data: DayTotal[] }) {
  const [active, setActive] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  // En pantallas angostas el gráfico se desplaza de lado: parte mostrando los días más recientes.
  useEffect(() => { if (plot.current) plot.current.scrollLeft = plot.current.scrollWidth; }, []);
  const max = niceMax(Math.max(...data.map((d) => d.total)));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / data.length;
  const barW = Math.max(2, slot - 2);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W - PAD.left;
    setActive(x < 0 || x > innerW ? null : Math.min(data.length - 1, Math.floor(x / slot)));
  }

  const d = active == null ? null : data[active];
  return (
    <figure className="chart" data-active={active != null}>
      <div className="chart-plot" ref={plot}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Ventas por día de los últimos 30 días"
           onPointerMove={onMove} onPointerLeave={() => setActive(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid-line" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="axis-label" x={PAD.left - 8} y={y(t) + 4} textAnchor="end">{compact(t)}</text>
          </g>
        ))}
        {data.map((day, i) => {
          const x = PAD.left + i * slot + 1;
          const h = (day.total / max) * innerH;
          return h > 0
            ? <path key={day.date} className="bar" data-on={i === active} d={barPath(x, y(day.total), barW, h)} />
            : <rect key={day.date} className="bar-zero" x={x} y={PAD.top + innerH - 1} width={barW} height={1} />;
        })}
        {data.map((day, i) => (i % 5 === (data.length - 1) % 5 ? (
          <text key={day.date} className="axis-label" x={PAD.left + i * slot + slot / 2} y={H - 6} textAnchor="middle">{shortDay(day.date)}</text>
        ) : null))}
      </svg>
      {d && active != null && (
        <div className="tooltip" style={{
          left: `${((PAD.left + active * slot + slot / 2) / W) * 100}%`,
          top: `${(Math.min(y(d.total), PAD.top + innerH - 4) / H) * 100}%`,
          // Cerca de los bordes el globo se corre hacia adentro para no salirse de la tarjeta.
          // Si la barra es muy alta, el globo va bajo su punta para no cortarse arriba.
          transform: `translate(${active < 4 ? -12 : active > data.length - 6 ? -88 : -50}%, ${y(d.total) < H * 0.35 ? "12px" : "calc(-100% - 8px)"})`,
        }}>
          <span className="cap">{longDay(d.date)}</span>
          <strong>{d.total ? clp(d.total) : "Sin ventas"}</strong>
          {d.units > 0 && <span>{num(d.units)} unidades</span>}
        </div>
      )}
      </div>
    </figure>
  );
}
