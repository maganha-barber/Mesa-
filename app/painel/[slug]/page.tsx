import { Suspense } from "react";
import type { Metadata } from "next";
import { Carregando } from "@/components/Carregando";
import PainelPage from "./Painel";

/** Instalado na tela de início, o painel abre como app (o manifest de cada casa vem da própria tela). */
export const metadata: Metadata = {
  appleWebApp: { capable: true, title: "Cozinha", statusBarStyle: "black" },
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <Suspense fallback={<main className="flex flex-1 items-center justify-center p-8 bg-jabuticaba text-white"><Carregando texto="Abrindo o painel…" /></main>}>
      <PainelPage />
    </Suspense>
  );
}
