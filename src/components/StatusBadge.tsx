import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import type { StockStatus } from "@/lib/types";

const MAP = {
  ok: { label: "OK", Icon: CircleCheck },
  bajo: { label: "Stock bajo", Icon: CircleAlert },
  agotado: { label: "Agotado", Icon: CircleX },
} as const;

export function StatusBadge({ status }: { status: StockStatus }) {
  const { label, Icon } = MAP[status];
  return (
    <span className={`badge badge-${status}`}>
      <Icon size={14} aria-hidden /> {label}
    </span>
  );
}
