import Link from "next/link";
import { BUSINESS } from "@/lib/business";

/** En la pantalla de ingreso va sin enlace: así Next no precarga "/" antes de que exista la sesión. */
export function Brand({ link = true }: { link?: boolean }) {
  const content = (
    <>
      <span className="brand-mark" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 32 32"><path d="M6 11 16 6l10 5v11l-10 5-10-5z M6 11l10 5 10-5 M16 16v11" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" /></svg>
      </span>
      <span>Inventario<small>{BUSINESS.name}</small></span>
    </>
  );
  return link ? <Link href="/" className="brand">{content}</Link> : <div className="brand">{content}</div>;
}
