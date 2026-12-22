"use client";
import { useRef, useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { api } from "@/lib/client";
import { formatarTelefone, soNumeros } from "@/lib/documento";
import { EMPRESA } from "@/lib/legal";
import { lerOrigem } from "@/lib/medicao";
import { Grao, Manchas } from "./Decor";

const campo = "mt-1.5 w-full rounded-[12px] border-2 border-loucca-3 bg-loucca px-4 py-3 font-sans text-lg font-normal outline-none placeholder:text-tinta-2/70 focus:border-jabuticaba";
const rotulo = "block font-display text-base font-bold";

function LinkWhats({ texto, children, className }: { texto: string; children: React.ReactNode; className: string }) {
  if (!EMPRESA.whatsapp) return null;
  return <a href={`https://wa.me/55${soNumeros(EMPRESA.whatsapp)}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener" className={className}>{children}</a>;
}

/** Pra quem ainda não quer criar a conta: deixa o contato e a gente mostra o Mesaí. Cai na aba Leads do admin. */
export function Contato() {
  const [d, setD] = useState({ nome: "", telefone: "", restaurante: "", cidade: "", site: "" });
  const [estado, setEstado] = useState<"livre" | "enviando" | "enviado">("livre");
  const [erro, setErro] = useState<string | null>(null);
  const trava = useRef(false);
  const muda = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: k === "telefone" ? formatarTelefone(e.target.value) : e.target.value });

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    trava.current = true;
    setErro(null);
    setEstado("enviando");
    try {
      await api("/api/lead", { ...d, ...lerOrigem() });
      setEstado("enviado");
    } catch (err) {
      setErro((err as Error).message);
      setEstado("livre");
    } finally {
      trava.current = false;
    }
  }

  return (
    <section id="contato" className="relative isolate scroll-mt-16 overflow-hidden bg-goiabada py-24 md:py-32">
      <Manchas variante="direita" />
      <Grao suave />
      <div className="relative z-[2] mx-auto grid max-w-7xl gap-10 px-5 md:grid-cols-2 md:items-center md:px-8">
        <div>
          <h2 data-entra className="font-display text-[clamp(2.6rem,5.5vw,5rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">Quer ver com o seu cardápio?</h2>
          <p data-entra className="mt-6 max-w-xl text-lg text-white/90 md:text-xl">Deixe o seu WhatsApp. A gente chama, mostra funcionando e tira as dúvidas, sem compromisso.</p>
          <LinkWhats texto="Oi! Quero conhecer o Mesaí." className="link-linha mt-6 inline-flex items-center gap-2 text-lg font-semibold hover:text-manga">
            <MessageCircle className="size-5" /> Prefiro chamar agora no WhatsApp
          </LinkWhats>
        </div>
        <div data-entra data-clarity-mask="true" className="rounded-[24px] bg-white p-6 text-jabuticaba sm:p-8">
          {estado === "enviado" ? (
            <div role="status" className="py-8 text-center">
              <CheckCircle2 className="mx-auto size-12 text-[#1d7a4a]" />
              <p className="mt-4 font-display text-3xl font-extrabold tracking-[-0.02em]">Recebemos!</p>
              <p className="mt-2 text-lg">A gente chama você no {d.telefone}.</p>
              <LinkWhats texto={`Oi! Sou ${d.nome.trim()}, do ${d.restaurante.trim()}. Quero conhecer o Mesaí.`} className="mt-6 inline-flex items-center gap-2 rounded-[12px] bg-manga px-5 py-3 font-display font-bold">
                <MessageCircle className="size-5" /> Adiantar a conversa
              </LinkWhats>
            </div>
          ) : (
            <form onSubmit={enviar} className="grid gap-4">
              <label className={rotulo}>Seu nome<input required minLength={2} maxLength={80} autoComplete="name" value={d.nome} onChange={muda("nome")} className={campo} /></label>
              <label className={rotulo}>WhatsApp<input required type="tel" inputMode="tel" autoComplete="tel-national" placeholder="(11) 98765-4321" value={d.telefone} onChange={muda("telefone")} className={campo} /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={rotulo}>Restaurante<input required minLength={2} maxLength={80} autoComplete="organization" value={d.restaurante} onChange={muda("restaurante")} className={campo} /></label>
                <label className={rotulo}>Cidade <span className="font-sans font-normal text-tinta-2">(opcional)</span><input maxLength={60} autoComplete="address-level2" value={d.cidade} onChange={muda("cidade")} className={campo} /></label>
              </div>
              {/* isca pra robô: fora da tela e do teclado */}
              <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden value={d.site} onChange={muda("site")} className="absolute -left-[9999px] size-px" />
              {erro && <p role="alert" className="font-semibold text-goiabada">{erro}</p>}
              <button disabled={estado === "enviando"} className="rounded-[12px] bg-jabuticaba px-6 py-4 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-[0.98] disabled:opacity-60">
                {estado === "enviando" ? "Enviando…" : "Quero que me chamem"}
              </button>
              <p className="text-sm text-tinta-2">Usamos os seus dados só pra falar do Mesaí com você. <a href="/privacidade" className="underline underline-offset-4">Política de privacidade</a></p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
