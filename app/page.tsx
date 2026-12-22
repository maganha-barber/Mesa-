import Image from "next/image";
import QRCode from "qrcode";
import { Acento, Logo } from "@/components/Marca";
import { Entradas } from "@/components/Entradas";
import { TabletHero } from "@/components/landing/TabletHero";
import { Navbar } from "@/components/landing/Navbar";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { ScrollFx } from "@/components/landing/ScrollFx";
import { Encaixe } from "@/components/landing/Encaixe";
import { PLANOS, reais } from "@/lib/planos";
import { ArrowUpRight, BellRing, ChefHat, Smartphone } from "lucide-react";
import { Botao } from "@/components/landing/Botao";
import { Precos } from "@/components/landing/Precos";
import { CupomInstagram, INSTAGRAM } from "@/components/landing/CupomInstagram";
import { QrTeste } from "@/components/landing/QrTeste";
import { Contato } from "@/components/landing/Contato";
import { PreferenciasCookies } from "@/components/Cookies";
import { AcentoReticula, Cruzes, Grao, Manchas } from "@/components/landing/Decor";

const atraso = (ms: number) => ({ "--atraso": `${ms}ms` }) as React.CSSProperties;
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.xn--mesa-ypa.com"; // mesaí.com

const VITRINE = [
  { foto: "/fotos/lasanha-bolonhesa.jpg", nome: "Lasanha à bolonhesa", preco: "R$ 62,90", classe: "col-span-2 row-span-2 md:col-span-7" },
  { foto: "/fotos/hamburguer.jpg", nome: "Hambúrguer da casa", preco: "R$ 44,90", classe: "md:col-span-5" },
  { foto: "/fotos/churrasco.jpg", nome: "Churrasco misto", preco: "R$ 69,90", classe: "md:col-span-5" },
  { foto: "/fotos/strogonoff.jpg", nome: "Strogonoff", preco: "R$ 54,90", classe: "md:col-span-4" },
  { foto: "/fotos/fettuccine-alfredo.jpg", nome: "Fettuccine Alfredo", preco: "R$ 58,90", classe: "md:col-span-4" },
  { foto: "/fotos/chope.jpg", nome: "Chope Pilsen", preco: "R$ 12,90", classe: "col-span-2 md:col-span-4" },
];

const FAIXA = ["Chamar garçom", "Pedir a conta", "Sem baixar app", "Cardápio com foto", "Pedido direto na cozinha", "Esgotou? Some na hora"];

const titulo = "font-display text-[clamp(2.5rem,5.4vw,4.6rem)] font-extrabold leading-[0.95] tracking-[-0.04em]";

export default async function Home() {
  const qr = await QRCode.toString(`${SITE}/m/demo-7`, { type: "svg", margin: 0, color: { dark: "#3a1230", light: "#ffffff" } });

  return (
    <main id="topo" className="flex-1 overflow-x-clip bg-jabuticaba text-white">
      <SmoothScroll />
      <Entradas />
      <Navbar />

      {/* Abertura: a pergunta e o tablet na mesa */}
      <section className="relative isolate overflow-hidden pt-[72px]">
        <Manchas variante="abertura" />
        <AcentoReticula className="-right-[8vw] bottom-[4%] hidden h-[64vh] w-[52vw] opacity-60 lg:block" />
        <Grao />
        <Cruzes />
        <div className="relative z-[2] mx-auto grid min-h-[calc(100svh-72px)] max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-14 px-5 pb-20 pt-10 md:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:pb-24">
          <div className="min-w-0">
            <h1 data-entra className="font-display text-[clamp(3.3rem,8vw,7.2rem)] font-extrabold leading-[0.88] tracking-[-0.05em]">
              A água acabou? Pede daí.
            </h1>
            <p data-entra style={atraso(90)} className="mt-7 max-w-[34rem] text-xl leading-relaxed text-white/90 md:text-2xl md:leading-snug">
              Um tablet em cada mesa, ou o QR no celular. O cliente pede e chama o garçom sem levantar o braço, e a cozinha recebe na hora.
            </p>
            <div data-entra style={atraso(180)} className="mt-10 flex flex-wrap items-center gap-5">
              <Botao href="#ao-vivo">Fazer um pedido de teste</Botao>
              <a href="#preco" className="link-linha font-display text-lg font-bold text-white/90 hover:text-manga">A partir de {reais(PLANOS.mesa.mensalCents)} por mês</a>
            </div>
          </div>
          <ScrollFx forca={0.6} className="min-w-0 max-sm:-mx-3">
            {/* 640 do tablet + as bordas dos avisos que saem pros lados */}
            <Encaixe base={680}><div className="px-5 pb-2"><TabletHero /></div></Encaixe>
          </ScrollFx>
        </div>
      </section>

      {/* Faixa rodando */}
      <div className="relative z-[3] -rotate-[1.5deg] overflow-hidden bg-manga py-4 text-jabuticaba">
        <div className="faixa">
          {[0, 1].map((k) => (
            <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 1}>
              {FAIXA.map((t) => (
                <span key={t} className="flex items-center gap-6 pr-6 font-display text-2xl font-extrabold tracking-[-0.02em] md:text-3xl">
                  {t} <Acento className="w-9 text-jabuticaba" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Ao vivo: o tablet de verdade e a cozinha de verdade */}
      <section id="ao-vivo" className="relative isolate overflow-hidden py-28 md:py-36">
        <Manchas variante="esquerda" />
        <Grao suave />
        <div className="relative z-[2] mx-auto max-w-7xl px-5 md:px-8">
          <div className="grid gap-6 md:grid-cols-2 md:items-end">
            <h2 data-entra className={titulo}>Peça aqui. Veja chegar ali.</h2>
            <p data-entra style={atraso(80)} className="text-lg text-white/90 md:text-xl">
              É o sistema funcionando, não um vídeo. Escolha um prato na mesa 7 e mande: em até 3 segundos ele aparece na cozinha<span className="max-md:hidden">, logo abaixo</span>. Aperte “Chamar garçom” e o painel avisa.
            </p>
          </div>

          {/* Computador e tablet: as duas telas de verdade, lado a lado na página. */}
          <div data-entra className="mt-14 max-md:hidden">
            <div className="rounded-[30px] bg-[#140510] p-3 ring-1 ring-white/10">
              <iframe src="/m/demo-7" title="Cardápio da mesa 7 no tablet (exemplo)" loading="lazy" data-lenis-prevent
                className="aspect-[16/10] max-h-[760px] w-full rounded-[20px] bg-loucca" />
            </div>
            <p className="mt-3 text-center text-base text-white/70">O tablet da mesa 7</p>
          </div>
          <div data-entra style={atraso(100)} className="mt-12 max-md:hidden">
            <div className="rounded-[26px] bg-white/10 p-3 ring-1 ring-white/10">
              <iframe src="/painel/demo" title="Painel da cozinha (exemplo)" loading="lazy" data-lenis-prevent
                className="h-[640px] w-full rounded-[18px] bg-loucca" />
            </div>
            <p className="mt-3 text-center text-base text-white/70">A tela da cozinha, no computador do caixa ou num tablet na parede</p>
          </div>

          {/* Celular: janela dentro da página não rola direito no iPhone. Cada tela abre inteira, numa aba nova,
              e dá pra ir e voltar entre as duas. */}
          <div className="mt-12 grid gap-4 md:hidden">
            <a href="/m/demo-7" target="_blank" rel="noopener" className="group block rounded-[24px] bg-manga p-5 text-jabuticaba transition active:scale-[0.98]">
              <span className="flex items-center gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-[14px] bg-jabuticaba text-manga"><Smartphone className="size-7" /></span>
                <span>
                  <span className="block font-display text-2xl font-extrabold leading-tight tracking-[-0.02em]">Abrir a mesa 7</span>
                  <span className="block text-base">Escolha um prato e mande pra cozinha.</span>
                </span>
              </span>
              <span className="mt-4 flex items-center justify-between rounded-[14px] bg-jabuticaba px-4 py-3 font-display text-lg font-bold text-white">
                Fazer o pedido <ArrowUpRight className="size-5 transition group-active:translate-x-1" />
              </span>
            </a>
            <a href="/painel/demo" target="_blank" rel="noopener" className="group block rounded-[24px] bg-white p-5 text-jabuticaba transition active:scale-[0.98]">
              <span className="flex items-center gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-[14px] bg-goiabada text-white"><ChefHat className="size-7" /></span>
                <span>
                  <span className="block font-display text-2xl font-extrabold leading-tight tracking-[-0.02em]">Abrir a cozinha</span>
                  <span className="block text-base">Veja o pedido chegar e mande pro fogo.</span>
                </span>
              </span>
              <span className="mt-4 flex items-center justify-between rounded-[14px] bg-loucca-2 px-4 py-3 font-display text-lg font-bold">
                Ver os pedidos <ArrowUpRight className="size-5 transition group-active:translate-x-1" />
              </span>
            </a>
            <p className="text-center text-base text-white/70">Cada um abre numa aba. Peça numa, troque de aba e veja chegar na outra.</p>
          </div>
        </div>
      </section>

      {/* Como funciona: os três objetos do caminho */}
      <section id="como" className="relative isolate overflow-hidden bg-[#2c0d24] py-28 md:py-36">
        <Manchas variante="direita" />
        <Grao suave />
        <Cruzes />
        <div className="relative z-[2] mx-auto max-w-7xl px-5 md:px-8">
          <h2 data-entra className={`${titulo} max-w-3xl`}>Do pedido ao prato, sem ninguém acenar.</h2>

          <div className="mt-16 grid gap-14 md:grid-cols-3 md:gap-8">
            <div data-entra>
              <div className="relative flex aspect-[4/5] items-center justify-center bg-manga p-8">
                <div className="w-[78%] rotate-[-3deg] rounded-[18px] bg-white p-6 text-center text-jabuticaba shadow-[0_24px_50px_-24px_rgba(58,18,48,0.6)] transition duration-500 hover:rotate-0">
                  <Logo className="text-2xl" />
                  <QrTeste inicial={qr} className="mx-auto mt-4 w-[78%] [&>svg]:h-auto [&>svg]:w-full" />
                  <div className="mt-4 font-display text-3xl font-extrabold">Mesa 7</div>
                  <div className="mt-1 text-sm">Aponte a câmera e peça daí mesmo</div>
                </div>
              </div>
              <h3 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.02em]">O cliente pede</h3>
              <p className="mt-2 text-lg text-white/90">No tablet da mesa ou pelo QR no próprio celular, sem baixar app. Esse QR funciona: aponte a câmera.</p>
            </div>

            <div data-entra style={atraso(90)}>
              {/* a comanda de papel pendurada no trilho da cozinha */}
              <div className="relative aspect-[4/5] overflow-hidden bg-loucca text-jabuticaba">
                <div className="absolute inset-x-0 top-[13%] h-4 bg-[#c9bcc6]" />
                <div className="absolute inset-x-0 top-[13%] mt-4 h-1.5 bg-[#ab9ba7]" />
                {/* comanda da frente */}
                <div className="comanda absolute left-[10%] top-[10%] w-[80%] -rotate-[2.5deg] bg-white px-5 pb-7 pt-8 transition duration-500 hover:rotate-0">
                  <span className="absolute left-1/2 top-2 size-3 -translate-x-1/2 rounded-full bg-[#ab9ba7]" />
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[1.65rem] font-extrabold leading-none">Mesa 4</span>
                    <span className="preco text-sm text-tinta-2">20:14</span>
                  </div>
                  <ul className="mt-4 space-y-3">
                    <li className="flex items-center gap-3">
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-[8px]"><Image src="/fotos/hamburguer.jpg" alt="" fill sizes="48px" className="object-cover" /></span>
                      <span className="min-w-0 text-base leading-tight"><b className="font-display text-lg">2×</b> Hambúrguer da casa</span>
                    </li>
                    <li className="pl-[3.75rem]">
                      <span className="inline-block -rotate-[7deg] rounded-[8px] border-[3px] border-goiabada px-2.5 py-0.5 font-display text-lg font-extrabold uppercase tracking-tight text-goiabada">sem cebola</span>
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="relative size-12 shrink-0 overflow-hidden rounded-[8px]"><Image src="/fotos/chope.jpg" alt="" fill sizes="48px" className="object-cover" /></span>
                      <span className="min-w-0 text-base leading-tight"><b className="font-display text-lg">1×</b> Chope Pilsen</span>
                    </li>
                  </ul>
                  <div className="mt-5 rounded-[10px] bg-jabuticaba py-2.5 text-center font-display font-bold text-white">Começar a preparar</div>
                </div>
                {/* o sino */}
                <span className="absolute bottom-[7%] right-[7%] flex items-center gap-2 rounded-[14px] bg-jabuticaba px-4 py-3 font-display text-lg font-bold text-white">
                  <BellRing className="size-5 text-manga" /> Plim! Mesa 4
                </span>
              </div>
              <h3 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.02em]">A cozinha recebe</h3>
              <p className="mt-2 text-lg text-white/90">O pedido chega no painel com a mesa e um aviso sonoro. A observação vem em destaque, não num papel amassado.</p>
            </div>

            <div data-entra style={atraso(180)}>
              {/* o celular do garçom com o prato pronto e o chamado saltando da tela */}
              <div className="relative aspect-[4/5] overflow-hidden bg-goiabada">
                <div className="absolute left-[18%] top-[8%] w-[60%] rotate-[4deg] rounded-[30px] bg-jabuticaba p-2.5 transition duration-500 hover:rotate-0">
                  <div className="overflow-hidden rounded-[22px] bg-loucca text-jabuticaba">
                    <div className="flex items-center justify-between px-4 pt-3 text-xs font-bold"><span>20:31</span><span className="h-1.5 w-10 rounded-full bg-jabuticaba/25" /></div>
                    <p className="px-4 pt-2 font-display text-lg font-extrabold">Pronto pra levar</p>
                    <div className="relative mx-3 mt-2 aspect-[4/3] overflow-hidden rounded-[14px]">
                      <Image src="/fotos/lasanha-bolonhesa.jpg" alt="" fill sizes="(min-width: 768px) 18vw, 55vw" className="object-cover" />
                      <span className="absolute left-2 top-2 rounded-[8px] bg-manga px-2 py-0.5 font-display text-sm font-extrabold text-jabuticaba">Mesa 2</span>
                    </div>
                    <p className="px-4 pt-2 font-display text-base font-bold leading-tight">Lasanha à bolonhesa</p>
                    <div className="mx-3 mb-3 mt-3 rounded-[10px] bg-jabuticaba py-2 text-center font-display text-sm font-bold text-white">Entregue</div>
                  </div>
                </div>
                {/* o chamado da mesa 9 por cima */}
                <div className="absolute bottom-[8%] left-[6%] right-[10%] -rotate-[3deg] rounded-[16px] bg-white p-4 text-jabuticaba">
                  <div className="flex items-center gap-2.5">
                    <Acento className="w-7 shrink-0 text-manga-escura" />
                    <span className="font-display text-xl font-extrabold leading-tight">Mesa 9 pediu a conta</span>
                  </div>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <span className="text-sm text-tinta-2">há 1 min · 4 pessoas</span>
                    <span className="preco text-xl font-bold">R$ 187,40</span>
                  </div>
                </div>
              </div>
              <h3 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.02em]">O garçom leva</h3>
              <p className="mt-2 text-lg text-white/90">Ele só anda quando tem prato pronto ou alguém chamou. Menos volta no salão, mais mesa atendida.</p>
            </div>
          </div>
        </div>
      </section>

      {/* O chamado: o acento vira botão */}
      <section className="relative isolate overflow-hidden bg-goiabada py-28 md:py-36">
        <AcentoReticula className="-left-[12vw] top-1/2 h-[60vh] w-[55vw] -translate-y-1/2 opacity-50 max-md:hidden" />
        <Grao suave />
        <div className="relative z-[2] mx-auto grid max-w-7xl items-center gap-12 px-5 md:grid-cols-[0.9fr_1.1fr] md:px-8">
          <div data-entra className="flex justify-center md:justify-start">
            <Acento className="w-[min(70vw,440px)] text-manga" />
          </div>
          <div>
            <h2 data-entra className={titulo}>O braço levantado virou botão.</h2>
            <p data-entra style={atraso(80)} className="mt-6 max-w-xl text-lg md:text-xl">
              “Chamar garçom” e “Pedir a conta” ficam sempre no alto da tela do tablet. O chamado aparece no painel com o número da mesa e há quanto tempo ela espera.
            </p>
            <ul data-entra style={atraso(160)} className="mt-8 space-y-4 text-lg md:text-xl">
              <li className="flex gap-3"><Acento className="mt-1.5 w-6 shrink-0 text-manga" /> Apertar duas vezes não gera dois chamados.</li>
              <li className="flex gap-3"><Acento className="mt-1.5 w-6 shrink-0 text-manga" /> A conta já vem somada com tudo que a mesa pediu.</li>
              <li className="flex gap-3"><Acento className="mt-1.5 w-6 shrink-0 text-manga" /> O cliente acompanha o pedido: na fila, no fogo, a caminho.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Vitrine: o cardápio com foto */}
      <section id="cardapio" className="relative isolate overflow-hidden py-28 md:py-36">
        <Manchas variante="baixo" />
        <Grao suave />
        <div className="relative z-[2] mx-auto max-w-7xl px-5 md:px-8">
          <div className="grid gap-6 md:grid-cols-2 md:items-end">
            <h2 data-entra className={titulo}>Prato com foto vende mais que nome no papel.</h2>
            <p data-entra style={atraso(80)} className="text-lg text-white/90 md:text-xl">
              Cada item com foto, descrição e preço. Acabou o strogonoff? Um toque no painel e ele aparece como esgotado em todas as mesas.
            </p>
          </div>
          <div className="mt-14 grid auto-rows-[200px] grid-cols-2 gap-3 md:auto-rows-[260px] md:grid-cols-12 md:gap-4">
            {VITRINE.map((p, i) => (
              <figure key={p.nome} data-entra style={atraso(i * 70)} className={`group relative ${p.classe}`}>
                <div className="relative h-full overflow-hidden bg-jabuticaba-2">
                  <Image src={p.foto} alt={p.nome} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
                {/* no celular o nome vem em cima do preço: lado a lado não cabia e virava "Fett…" */}
                <figcaption className="absolute inset-x-2 bottom-2 flex flex-col gap-0.5 bg-white px-3 py-2 text-jabuticaba sm:inset-x-3 sm:bottom-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-3.5 sm:py-2.5">
                  <span className="line-clamp-2 font-display text-[0.95rem] font-bold leading-tight sm:text-base md:text-lg">{p.nome}</span>
                  <span className="preco shrink-0 text-sm font-bold sm:text-base md:text-lg">{p.preco}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Preço: dois planos, mensal ou anual */}
      <Precos />

      <CupomInstagram />

      <Contato />

      <footer className="relative isolate overflow-hidden px-5 pb-8 pt-28 md:px-8">
        <Manchas variante="baixo" />
        <Grao />
        <div className="relative z-[2] mx-auto max-w-7xl">
          <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
            <h2 data-entra className={`${titulo} max-w-2xl`}>Em uma tarde a sua casa está no ar.</h2>
            <div data-entra style={atraso(80)}><Botao href="/entrar?modo=criar">Quero no meu restaurante</Botao></div>
          </div>
          <Logo className="mt-20 text-[clamp(4.5rem,24vw,21rem)]" />
          <div className="mt-8 grid gap-4 text-base md:grid-cols-[1fr_auto_1fr] md:items-center">
            <span className="text-white/80">Cardápio e pedido direto da mesa</span>
            <span className="flex flex-wrap gap-x-6 gap-y-2 font-semibold">
              <a href={INSTAGRAM} target="_blank" rel="noopener" className="link-linha hover:text-manga">Instagram</a>
              <a href="#ao-vivo" className="link-linha hover:text-manga">Testar</a>
              <a href="#preco" className="link-linha hover:text-manga">Preço</a>
              <a href="/entrar" className="link-linha hover:text-manga">Entrar</a>
            </span>
            <span className="flex flex-wrap gap-x-3 text-white/80 md:justify-end">© 2026 Mesaí · <a href="/termos" className="link-linha hover:text-white">Termos</a> · <a href="/privacidade" className="link-linha hover:text-white">Privacidade</a> · <a href="/creditos" className="link-linha hover:text-white">Créditos das fotos</a> <PreferenciasCookies className="link-linha hover:text-white" /></span>
          </div>
        </div>
      </footer>
    </main>
  );
}
