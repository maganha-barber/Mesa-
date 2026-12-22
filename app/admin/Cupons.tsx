"use client";
import { useCallback, useEffect, useState } from "react";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { usePopup } from "@/components/Popup";
import { api } from "@/lib/client";
import type { CupomAdmin } from "@/lib/planos";
import { brl } from "@/lib/types";
import { Cartao, Vazio } from "./partes";

type Tipo = "dias" | "desconto";
const campo = "mt-1 w-full rounded-[10px] bg-loucca px-3 py-2.5 outline-none focus:ring-2 focus:ring-jabuticaba";
const hoje = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const dia = (iso: string) => iso.split("-").reverse().join("/");
const meses = (n: number) => `${n} ${n === 1 ? "mês" : "meses"}`;
const premio = (c: Pick<CupomAdmin, "dias" | "descontoCents" | "meses">) => (c.dias ? `${c.dias} ${c.dias === 1 ? "dia" : "dias"} grátis` : `${brl(c.descontoCents)} de desconto por ${meses(c.meses)}`);
function estado(c: CupomAdmin): [string, string] {
  if (!c.ativo) return ["Pausado", "bg-loucca-3 text-tinta"];
  if (c.validoAte && c.validoAte < hoje()) return ["Venceu", "bg-jabuticaba text-white"];
  if (c.limite && c.usos >= c.limite) return ["Esgotado", "bg-jabuticaba text-white"];
  return ["Valendo", "bg-[#d5efdf] text-[#14532d]"];
}

const vazio = { codigo: "", dias: "15", valor: "", meses: "3", validoAte: "", limite: "" };
const doCupom = (c: CupomAdmin): typeof vazio => ({
  codigo: c.codigo, dias: String(c.dias || 15), valor: c.descontoCents ? (c.descontoCents / 100).toFixed(2).replace(".", ",") : "",
  meses: String(c.meses || 3), validoAte: c.validoAte ?? "", limite: c.limite ? String(c.limite) : "",
});

/** O mesmo formulário cria e edita (com `cupom`). */
function FormCupom({ cupom, ocupado, erro, limparErro, onEnviar, onCancelar }: {
  cupom?: CupomAdmin; ocupado: boolean; erro: string | null; limparErro: () => void; onEnviar: (corpo: object) => Promise<boolean>; onCancelar?: () => void;
}) {
  const [tipo, setTipo] = useState<Tipo>(cupom?.descontoCents ? "desconto" : "dias");
  const [f, setF] = useState(cupom ? doCupom(cupom) : vazio);
  const muda = (k: keyof typeof vazio) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: k === "codigo" ? e.target.value.toUpperCase() : e.target.value }); limparErro(); };
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const valor = Number(f.valor.replace(/\./g, "").replace(",", "."));
    const ok = await onEnviar({ codigo: f.codigo, tipo, validoAte: f.validoAte, limite: f.limite, ...(tipo === "dias" ? { dias: f.dias } : { descontoCents: Math.round(valor * 100), meses: f.meses }) });
    if (ok && !cupom) setF(vazio);
  }
  return (
    <form onSubmit={enviar}>
        <div role="group" aria-label="O que o cupom dá" className="inline-flex gap-1 rounded-[12px] bg-loucca p-1">
          {([["dias", "Dias grátis"], ["desconto", "Desconto em R$"]] as const).map(([k, nome]) => (
            <button key={k} type="button" aria-pressed={tipo === k} onClick={() => { setTipo(k); limparErro(); }} className={`rounded-[9px] px-4 py-2 font-semibold transition ${tipo === k ? "bg-jabuticaba text-white" : "hover:bg-loucca-2"}`}>{nome}</button>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <label className="font-semibold">Código<input required value={f.codigo} onChange={muda("codigo")} maxLength={24} placeholder="Ex.: PEDEDAI" autoComplete="off" disabled={!!cupom?.usos} className={`${campo} uppercase placeholder:normal-case disabled:opacity-60`} />{!!cupom?.usos && <span className="mt-1 block text-sm font-normal text-tinta-2">Já foi usado, então o código não muda.</span>}</label>
          {tipo === "dias"
            ? <label className="font-semibold">Dias grátis<input required type="number" min={1} max={365} value={f.dias} onChange={muda("dias")} className={campo} /></label>
            : <>
              <label className="font-semibold">Desconto por mês (R$)<input required inputMode="decimal" value={f.valor} onChange={muda("valor")} placeholder="Ex.: 50,00" className={campo} /></label>
              <label className="font-semibold">Por quantos meses<input required type="number" min={1} max={24} value={f.meses} onChange={muda("meses")} className={campo} /></label>
            </>}
          <label className="font-semibold">Vale até (opcional)<input type="date" min={cupom?.validoAte && cupom.validoAte < hoje() ? cupom.validoAte : hoje()} value={f.validoAte} onChange={muda("validoAte")} className={campo} /></label>
          <label className="font-semibold">Limite de usos (opcional)<input type="number" min={Math.max(1, cupom?.usos ?? 0)} value={f.limite} onChange={muda("limite")} placeholder="Sem limite" className={campo} /></label>
        </div>
        <p className="mt-3 text-tinta-2">{tipo === "dias"
          ? "Contam do dia em que a casa é criada. Vale no mensal e no anual. Sem cupom não tem teste grátis."
          : "O desconto começa no primeiro pagamento e vale só no plano mensal. Não dá dias grátis."} Cada pessoa usa uma vez.{cupom && " Quem já usou continua com o que ganhou."}</p>
        {erro && <p role="alert" className="mt-3 rounded-[12px] bg-goiabada px-4 py-3 text-white">{erro}</p>}
        <button disabled={ocupado} className="mt-4 rounded-[12px] bg-manga px-6 py-3 font-display font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-[0.98] disabled:opacity-60">{ocupado ? "Salvando…" : cupom ? "Salvar" : "Criar cupom"}</button>
        {onCancelar && <button type="button" onClick={onCancelar} className="ml-2 rounded-[12px] px-5 py-3 font-display font-bold hover:bg-loucca-2">Cancelar</button>}
    </form>
  );
}

/** Aba Cupons: cria, edita, pausa e apaga. Quem já usou um cupom não perde nada quando ele sai daqui. */
export function Cupons() {
  const popup = usePopup();
  const [lista, setLista] = useState<CupomAdmin[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try { setLista((await api<{ cupons: CupomAdmin[] }>("/api/admin/cupons")).cupons); } catch (e) { setErro((e as Error).message); }
  }, []);
  useEffect(() => { void Promise.resolve().then(carregar); }, [carregar]);

  async function mandar(corpo: object) {
    setOcupado(true);
    try { setLista((await api<{ cupons: CupomAdmin[] }>("/api/admin/cupons", corpo)).cupons); setErro(null); return true; }
    catch (e) { setErro((e as Error).message); return false; }
    finally { setOcupado(false); }
  }
  async function apagar(c: CupomAdmin) {
    if (await popup.confirmar(`Apagar o cupom ${c.codigo}?`, { texto: "Ninguém mais consegue usar. Quem já usou continua com o que ganhou.", ok: "Apagar", perigo: true })) await mandar({ action: "apagar", codigo: c.codigo });
  }

  return (
    <>
      {popup.elemento}
      <Cartao titulo="Criar cupom">
        <FormCupom ocupado={ocupado} erro={editando ? null : erro} limparErro={() => setErro(null)} onEnviar={(corpo) => mandar({ action: "criar", ...corpo })} />
      </Cartao>

      <section className="mt-4 flex flex-col gap-3">
        {!lista && !erro && <Vazio>Abrindo os cupons…</Vazio>}
        {lista?.length === 0 && <Vazio>Nenhum cupom criado ainda.</Vazio>}
        {lista?.map((c) => {
          const [nome, cor] = estado(c);
          if (editando === c.codigo) return (
            <article key={c.codigo} className="rounded-[16px] bg-white p-4 ring-2 ring-jabuticaba md:p-5">
              <h3 className="mb-3 font-display text-lg font-extrabold [overflow-wrap:anywhere]">Editar {c.codigo}</h3>
              <FormCupom cupom={c} ocupado={ocupado} erro={erro} limparErro={() => setErro(null)} onCancelar={() => { setEditando(null); setErro(null); }}
                onEnviar={async (corpo) => { const ok = await mandar({ action: "editar", original: c.codigo, ...corpo }); if (ok) setEditando(null); return ok; }} />
            </article>
          );
          return (
            <article key={c.codigo} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[16px] bg-white p-4">
              <div className="min-w-[200px] flex-1">
                <h3 className="flex flex-wrap items-center gap-2 font-display text-lg font-extrabold [overflow-wrap:anywhere]">{c.codigo}<span className={`rounded-[8px] px-2.5 py-1 font-sans text-sm font-bold ${cor}`}>{nome}</span></h3>
                <p>{premio(c)}</p>
                <p className="text-sm text-tinta-2">{c.limite ? `${c.usos} de ${c.limite} usos` : `${c.usos} ${c.usos === 1 ? "uso" : "usos"}`} · {c.validoAte ? `até ${dia(c.validoAte)}` : "sem data pra acabar"}</p>
              </div>
              <button onClick={() => void navigator.clipboard.writeText(c.codigo)} aria-label={`Copiar ${c.codigo}`} className="rounded-[10px] p-2.5 hover:bg-loucca-2"><Copy className="size-4" /></button>
              <button disabled={ocupado} onClick={() => { setEditando(c.codigo); setErro(null); }} aria-label={`Editar ${c.codigo}`} className="flex items-center gap-2 rounded-[10px] bg-loucca-2 px-3.5 py-2.5 font-semibold hover:bg-loucca-3"><Pencil className="size-4" /> Editar</button>
              <button disabled={ocupado} onClick={() => mandar({ action: "mudar", codigo: c.codigo, ativo: !c.ativo })} className="rounded-[10px] bg-loucca-2 px-3.5 py-2.5 font-semibold hover:bg-loucca-3">{c.ativo ? "Pausar" : "Voltar a valer"}</button>
              <button disabled={ocupado} onClick={() => apagar(c)} aria-label={`Apagar ${c.codigo}`} className="rounded-[10px] p-2.5 text-goiabada hover:bg-loucca-2"><Trash2 className="size-4" /></button>
            </article>
          );
        })}
      </section>
    </>
  );
}
