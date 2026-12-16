import { Suspense } from "react";
import Entrar from "./Entrar";

export const metadata = { title: "Entrar · Mesaí" };

export default function Page() {
  return (
    <Suspense fallback={<main className="flex-1 bg-jabuticaba" />}>
      <Entrar />
    </Suspense>
  );
}
