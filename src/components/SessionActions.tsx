"use client";

import { LogOut, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResetButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function reset() {
    if (!confirm("¿Restaurar los datos de ejemplo? Se borran los productos y movimientos actuales.")) return;
    setBusy(true);
    await fetch("/api/reset", { method: "POST" });
    setBusy(false);
    router.refresh();
  }
  return (
    <button type="button" className="link-btn" onClick={reset} disabled={busy}>
      <RotateCcw size={16} aria-hidden /> {busy ? "Restaurando…" : "Restaurar datos de ejemplo"}
    </button>
  );
}

export function LogoutButton() {
  return (
    <button type="button" className="link-btn" onClick={async () => { await fetch("/api/logout", { method: "POST" }); window.location.assign("/login"); }}>
      <LogOut size={16} aria-hidden /> Cerrar sesión
    </button>
  );
}
