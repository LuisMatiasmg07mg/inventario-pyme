import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/ProductForm";

export const metadata: Metadata = { title: "Nuevo producto" };

export default function NewProductPage() {
  return (
    <>
      <Link href="/productos" className="crumb"><ChevronLeft size={16} aria-hidden /> Productos</Link>
      <div className="page-head"><div><h1>Nuevo producto</h1><p>¿Son muchos? Súbelos todos juntos desde <Link href="/excel" className="row-link">un Excel</Link>.</p></div></div>
      <section className="card card-pad" style={{ maxWidth: 720 }}><ProductForm /></section>
    </>
  );
}
