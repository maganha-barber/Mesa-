import { Suspense } from "react";
import { Carregando } from "@/components/Carregando";
import PainelPage from "./Painel";

export default function Page() {
  return (
    <Suspense fallback={<main className="flex flex-1 items-center justify-center p-8 bg-jabuticaba text-white"><Carregando texto="Abrindo o painel…" /></main>}>
      <PainelPage />
    </Suspense>
  );
}
