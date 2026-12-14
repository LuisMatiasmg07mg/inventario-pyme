import Link from "next/link";

export type HBarItem = { key: string; label: string; value: number; display: string; sub?: string; href?: string };

/** Barras horizontales simples: una sola serie, el valor escrito al lado, nunca solo el color. */
export function HBars({ items, label }: { items: HBarItem[]; label: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="hbars" aria-label={label}>
      {items.map((item) => (
        <li key={item.key} className="hbar">
          <div className="hbar-top">
            <span className="hbar-name">{item.href ? <Link href={item.href} className="row-link">{item.label}</Link> : item.label}</span>
            <span className="num"><strong>{item.display}</strong>{item.sub && <span className="muted"> · {item.sub}</span>}</span>
          </div>
          <div className="hbar-track" aria-hidden><div className="hbar-fill" style={{ width: `${(item.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
