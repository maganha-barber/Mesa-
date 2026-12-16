import { Suspense } from "react";
import PainelPage from "./Painel";

export default function Page() {
  return (
    <Suspense fallback={<main className="flex flex-1 items-center justify-center text-cinza">Carregando painel…</main>}>
      <PainelPage />
    </Suspense>
  );
}
