import { Suspense } from "react";
import type { Metadata } from "next";
import { Carregando } from "@/components/Carregando";
import MesaPage from "./Mesa";

/** Instalada na tela de início, a mesa abre como app: tela cheia, sem endereço nem abas (o manifest de cada mesa vem da própria tela). */
export const metadata: Metadata = {
  title: "Cardápio da mesa",
  appleWebApp: { capable: true, title: "Cardápio", statusBarStyle: "black" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<main className="flex flex-1 items-center justify-center p-8 bg-loucca text-jabuticaba"><Carregando texto="Abrindo o cardápio…" /></main>}>
      <MesaPage />
    </Suspense>
  );
}
