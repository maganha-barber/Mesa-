"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Pagination, usePagination } from "@/components/Pagination";
import { Busca } from "./Busca";
import { Filtros, useAcoes, Vazio, type DadosAdmin } from "./partes";

/** Contas: os logins. Quem criou conta e não montou a casa parou no meio do caminho. */
export function Contas({ d, onMudou }: { d: DadosAdmin; onMudou: () => void }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"todas" | "sem">("todas");
  const acoes = useAcoes(onMudou);
  const sem = d.contasLogin.filter((c) => !c.casas.length && !c.admin);
  const q = busca.trim().toLowerCase();
  const lista = (filtro === "sem" ? sem : d.contasLogin).filter((c) => !q || [c.email, ...c.casas].some((x) => x.toLowerCase().includes(q)));
  const pag = usePagination(lista, 15);
  return (
    <>
      {acoes.elemento}
      <div className="flex flex-wrap items-center gap-3">
        <Busca valor={busca} onChange={(v) => { setBusca(v); pag.setPage(1); }} dica="Buscar e-mail ou casa" />
        <Filtros valor={filtro} onChange={(k) => { setFiltro(k); pag.setPage(1); }} opcoes={[{ k: "todas", nome: "Todas", n: d.contasLogin.length }, { k: "sem", nome: "Sem casa", n: sem.length }]} />
      </div>
      {lista.length === 0 ? <div className="mt-4"><Vazio>Nenhuma conta com esse filtro.</Vazio></div> : (
        <ul className="mt-4 divide-y divide-loucca-2 rounded-[18px] bg-white px-4">
          {pag.items.map((c) => (
            <li key={c.email} className="flex items-center gap-3 py-3">
              <span className="min-w-0 flex-1"><b className="block truncate">{c.email}</b><span className="block text-sm text-tinta-2">{c.casas.join(", ") || "Criou a conta e não montou a casa"}</span></span>
              {c.admin ? <span className="rounded-[8px] bg-manga px-2.5 py-1 text-sm font-bold">Admin</span>
                : c.email.includes("@") && <button disabled={acoes.mudando} onClick={() => acoes.excluir(c.email)} aria-label={`Excluir a conta ${c.email}`} className="rounded-[10px] p-2.5 text-goiabada hover:bg-loucca-2 disabled:opacity-50"><Trash2 className="size-4" /></button>}
            </li>
          ))}
        </ul>
      )}
      <Pagination {...pag} />
    </>
  );
}
