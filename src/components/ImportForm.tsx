"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { num, plural } from "@/lib/format";

type Preview = {
  file: string;
  errors: { line: number; message: string }[];
  create: { sku: string; name: string; stock: number }[];
  update: { sku: string; name: string }[];
  saved?: { created: number; updated: number };
  error?: string;
};

export function ImportForm() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"check" | "save" | null>(null);
  const [over, setOver] = useState(false);

  async function send(f: File, confirm: boolean) {
    const body = new FormData();
    body.set("file", f);
    if (confirm) body.set("confirmar", "1");
    setBusy(confirm ? "save" : "check");
    setError("");
    const res = await fetch("/api/import", { method: "POST", body });
    const data = await res.json().catch(() => ({ error: "Respuesta inesperada del servidor" }));
    setBusy(null);
    if (!res.ok && !data.create) { setError(data.error ?? "No se pudo leer el archivo"); setPreview(null); return; }
    setPreview(data);
    if (data.saved) router.refresh();
  }

  function choose(f: File | undefined) {
    // Se vacía el input para que elegir de nuevo el mismo archivo (ya corregido) vuelva a disparar la revisión.
    if (input.current) input.current.value = "";
    if (!f) return;
    setFile(f);
    setPreview(null);
    void send(f, false);
  }

  const total = preview ? preview.create.length + preview.update.length : 0;

  return (
    <div className="form">
      <label className="drop" data-over={over}
             onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
             onDrop={(e) => { e.preventDefault(); setOver(false); choose(e.dataTransfer.files[0]); }}>
        <input ref={input} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
               onChange={(e) => choose(e.target.files?.[0])} />
        <FileSpreadsheet size={28} aria-hidden style={{ color: "var(--accent)" }} />
        <strong>{file ? file.name : "Arrastra tu Excel aquí o haz clic para elegirlo"}</strong>
        <span className="muted small">Archivos .xlsx o .csv, hasta 2 MB. Se usa la primera hoja.</span>
      </label>

      {busy === "check" && <p className="muted" role="status">Revisando el archivo…</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {preview && !preview.saved && (
        <div className="card card-pad form" aria-live="polite">
          <div className="summary-row">
            <span className="pill pill-new">{plural(preview.create.length, "nuevo")}</span>
            <span className="pill pill-upd">{preview.update.length} se actualizan</span>
            {preview.errors.length > 0 && <span className="pill pill-err">{preview.errors.length === 1 ? "1 fila con error" : `${preview.errors.length} filas con error`}</span>}
          </div>

          {preview.errors.length > 0 && (
            <div>
              <p style={{ fontWeight: 600, marginBottom: 6 }}>Corrige estas filas en tu Excel y vuelve a subirlo:</p>
              <div className="table-wrap card">
                <table>
                  <thead><tr><th className="num">Fila</th><th>Problema</th></tr></thead>
                  <tbody>
                    {preview.errors.slice(0, 50).map((e) => <tr key={e.line}><td className="num">{e.line}</td><td>{e.message}</td></tr>)}
                  </tbody>
                </table>
              </div>
              {preview.errors.length > 50 && <p className="muted small">Y {preview.errors.length - 50} filas más.</p>}
            </div>
          )}

          {total > 0 && (
            <details open={total <= 12}>
              <summary className="muted" style={{ cursor: "pointer" }}>Ver {total === 1 ? "el producto" : `los ${total} productos`} del archivo</summary>
              <div className="table-wrap card" style={{ marginTop: 8 }}>
                <table>
                  <thead><tr><th>SKU</th><th>Producto</th><th>Acción</th></tr></thead>
                  <tbody>
                    {preview.create.map((r) => <tr key={r.sku}><td className="mono">{r.sku}</td><td>{r.name}</td><td>Nuevo{r.stock ? `, stock ${num(r.stock)}` : ""}</td></tr>)}
                    {preview.update.map((r) => <tr key={r.sku}><td className="mono">{r.sku}</td><td>{r.name}</td><td className="muted">Actualizar datos</td></tr>)}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          {preview.error && <p className="alert alert-error">{preview.error}</p>}
          <div className="actions">
            <button type="button" className="btn btn-primary" disabled={!file || busy != null || preview.errors.length > 0 || total === 0}
                    onClick={() => file && send(file, true)}>
              <Upload size={16} aria-hidden /> {busy === "save" ? "Importando…" : `Importar ${plural(total, "producto")}`}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => { setFile(null); setPreview(null); if (input.current) input.current.value = ""; }}>Cancelar</button>
          </div>
        </div>
      )}

      {preview?.saved && (
        <p className="alert alert-ok" role="status">
          Importación lista: {plural(preview.saved.created, "producto creado", "productos creados")} y {plural(preview.saved.updated, "actualizado", "actualizados")}.{" "}
          <Link href="/productos" className="row-link">Ver productos</Link>
        </p>
      )}
    </div>
  );
}
