"use client";

import { ArrowLeftRight, FileSpreadsheet, LayoutDashboard, Package } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/movimientos", label: "Movimientos", icon: ArrowLeftRight },
  { href: "/excel", label: "Excel", icon: FileSpreadsheet },
];

export function Nav({ lowStock }: { lowStock: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  return (
    <nav className="nav" aria-label="Secciones">
      {LINKS.map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}>
          <Icon size={18} aria-hidden />
          {label}
          {href === "/productos" && lowStock > 0 && (
            <span className="nav-count" title={`${lowStock} productos para reponer`}>
              {lowStock}<span className="sr-only"> para reponer</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
