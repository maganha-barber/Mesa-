import { Suspense } from "react";
import { Carregando } from "@/components/Carregando";
import MesaPage from "./Mesa";

export default function Page() {
  return (
    <Suspense fallback={<main className="flex flex-1 items-center justify-center p-8 bg-loucca text-jabuticaba"><Carregando texto="Abrindo o cardápio…" /></main>}>
      <MesaPage />
    </Suspense>
  );
}
