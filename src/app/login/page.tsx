import type { Metadata } from "next";
import { Brand } from "@/components/Brand";
import { LoginForm } from "@/components/LoginForm";
import { DEMO_PASSWORD } from "@/lib/auth";

export const metadata: Metadata = { title: "Ingresar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const demo = !process.env.ADMIN_PASSWORD?.trim();
  return (
    <main className="login-page">
      <div className="card login">
        <Brand link={false} />
        <div>
          <h1>Ingresar al inventario</h1>
          <p className="muted">Productos, stock, ventas y reportes del negocio.</p>
        </div>
        {demo && <p className="hint-box">Es una demo: la contraseña es <strong className="mono">{DEMO_PASSWORD}</strong></p>}
        <LoginForm next={next?.startsWith("/") && !next.startsWith("//") ? next : "/"} />
      </div>
    </main>
  );
}
