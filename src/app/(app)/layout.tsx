import { Brand } from "@/components/Brand";
import { Nav } from "@/components/Nav";
import { LogoutButton, ResetButton } from "@/components/SessionActions";
import { getRepository, isDemoMode } from "@/lib/db";
import { stockStatus } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const products = await (await getRepository()).listProducts();
  const lowStock = products.filter((p) => stockStatus(p) !== "ok").length;
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <Nav lowStock={lowStock} />
        <div className="sidebar-foot">
          {isDemoMode() && <p className="demo-note">Modo demo: los datos viven en memoria y se reinician con el servidor.</p>}
          <ResetButton />
          <LogoutButton />
        </div>
      </aside>
      <header className="mobilebar">
        <div className="mobilebar-top">
          <Brand />
          <LogoutButton />
        </div>
        <Nav lowStock={lowStock} />
      </header>
      <main className="main" id="contenido">{children}</main>
    </div>
  );
}
