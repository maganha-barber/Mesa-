import { Suspense } from "react";
import MesaPage from "./Mesa";

export default function Page() {
  return (
    <Suspense fallback={<main className="flex flex-1 items-center justify-center p-8 text-cinza">Carregando cardápio…</main>}>
      <MesaPage />
    </Suspense>
  );
}
