import type { Metadata } from "next";
import { Configuracoes } from "./Configuracoes";

export const metadata: Metadata = { title: "Configurações da conta · Mesaí", robots: { index: false, follow: false } };

export default function Page() {
  return <Configuracoes />;
}
