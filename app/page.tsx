import Image from "next/image";
import QRCode from "qrcode";
import { Acento, Logo } from "@/components/Marca";
import { Entradas } from "@/components/Entradas";
import { TabletHero } from "@/components/landing/TabletHero";
import { Navbar } from "@/components/landing/Navbar";
import { SmoothScroll } from "@/components/landing/SmoothScroll";
import { ScrollFx } from "@/components/landing/ScrollFx";
import { Botao } from "@/components/landing/Botao";
import { AcentoReticula, Cruzes, Grao, Manchas, Pixels } from "@/components/landing/Decor";
import creditos from "@/public/fotos/credits.json";

const atraso = (ms: number) => ({ "--atraso": `${ms}ms` }) as React.CSSProperties;
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://mesa-seven-theta.vercel.app";

const VITRINE = [
  { foto: "/fotos/lasanha.jpg", nome: "Lasanha à bolonhesa", preco: "R$ 62,90", classe: "col-span-2 row-span-2 md:col-span-7" },
  { foto: "/fotos/bruschetta.jpg", nome: "Bruschetta", preco: "R$ 28,90", classe: "md:col-span-5" },
  { foto: "/fotos/tiramisu.jpg", nome: "Tiramisù", preco: "R$ 24,90", classe: "md:col-span-5" },
  { foto: "/fotos/batata.webp", nome: "Batata rústica", preco: "R$ 32,90", classe: "md:col-span-4" },
  { foto: "/fotos/fettuccine.jpg", nome: "Fettuccine Alfredo", preco: "R$ 58,90", classe: "md:col-span-4" },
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
        <AcentoReticula className="-left-[12vw] top-[8%] h-[70vh] w-[64vw] opacity-80" />
        <Grao />
        <Cruzes />
        <div className="relative z-[2] mx-auto grid min-h-[calc(100svh-72px)] max-w-7xl items-center gap-14 px-5 pb-20 pt-10 md:px-8 lg:grid-cols-[1fr_1.05fr] lg:pb-24">
          <div>
            <h1 data-entra className="font-display text-[clamp(3.3rem,8vw,7.2rem)] font-extrabold leading-[0.88] tracking-[-0.05em]">
              A água acabou? Pede daí.
            </h1>
            <p data-entra style={atraso(90)} className="mt-7 max-w-[34rem] text-xl leading-relaxed text-white/90 md:text-2xl md:leading-snug">
              Um tablet em cada mesa, ou o QR no celular. O cliente pede e chama o garçom sem levantar o braço, e a cozinha recebe na hora.
            </p>
            <div data-entra style={atraso(180)} className="mt-10 flex flex-wrap items-center gap-5">
              <Botao href="#ao-vivo">Fazer um pedido de teste</Botao>
              <a href="#preco" className="link-linha font-display text-lg font-bold text-white/90 hover:text-manga">A partir de R$ 149 por mês</a>
            </div>
          </div>
          <ScrollFx forca={0.6}>
            <TabletHero />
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
              É o sistema funcionando, não um vídeo. Escolha um prato no tablet da mesa 7 e mande: em até 3 segundos ele aparece na cozinha, logo abaixo. Aperte “Chamar garçom” e o painel avisa.
            </p>
          </div>

          <div data-entra className="mt-14">
            <div className="rounded-[30px] bg-[#140510] p-3 ring-1 ring-white/10">
              <iframe src="/m/demo-7" title="Cardápio da mesa 7 no tablet (exemplo)" loading="lazy" data-lenis-prevent
                className="aspect-[16/10] max-h-[760px] w-full rounded-[20px] bg-loucca" />
            </div>
            <p className="mt-3 text-center text-base text-white/70">O tablet da mesa 7</p>
          </div>
          <div data-entra style={atraso(100)} className="mt-12">
            <div className="rounded-[26px] bg-white/10 p-3 ring-1 ring-white/10">
              <iframe src="/painel/demo" title="Painel da cozinha (exemplo)" loading="lazy" data-lenis-prevent
                className="h-[640px] w-full rounded-[18px] bg-loucca" />
            </div>
            <p className="mt-3 text-center text-base text-white/70">A tela da cozinha, no computador do caixa ou num tablet na parede</p>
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
              <div className="relative flex aspect-[4/5] items-center justify-center rounded-[24px] bg-manga p-8">
                <Pixels variante="a" tam={12} cor="bg-jabuticaba" className="absolute -right-3 -top-3" />
                <div className="w-[78%] rotate-[-3deg] rounded-[18px] bg-white p-6 text-center text-jabuticaba shadow-[0_24px_50px_-24px_rgba(58,18,48,0.6)] transition duration-500 hover:rotate-0">
                  <Logo className="text-2xl" />
                  <div className="mx-auto mt-4 w-[78%] [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
                  <div className="mt-4 font-display text-3xl font-extrabold">Mesa 7</div>
                  <div className="mt-1 text-sm">Aponte a câmera e peça daí mesmo</div>
                </div>
              </div>
              <h3 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.02em]">O cliente pede</h3>
              <p className="mt-2 text-lg text-white/90">No tablet da mesa ou pelo QR no próprio celular, sem baixar app. Esse QR funciona: aponte a câmera.</p>
            </div>

            <div data-entra style={atraso(90)}>
              <div className="relative flex aspect-[4/5] flex-col justify-center gap-3 rounded-[24px] bg-loucca p-6 text-jabuticaba md:p-7">
                <Pixels variante="b" tam={12} cor="bg-goiabada" className="absolute -bottom-3 -left-3" />
                <div className="rounded-[16px] bg-[#fff3d6] p-5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-display text-2xl font-extrabold"><Acento className="w-6 text-manga-escura" /> Mesa 4</span>
                    <span className="text-base">agora</span>
                  </div>
                  <ul className="mt-3 space-y-1.5 text-lg">
                    <li><b className="font-display">2×</b> Fettuccine Alfredo</li>
                    <li className="ml-8 w-fit rounded-[8px] bg-goiabada px-2 py-0.5 text-base font-semibold text-white">sem cebola</li>
                    <li><b className="font-display">1×</b> Chope Pilsen</li>
                  </ul>
                  <div className="mt-4 rounded-[10px] bg-jabuticaba py-2.5 text-center font-display font-bold text-white">Começar a preparar</div>
                </div>
                <div className="rounded-[16px] bg-white p-4 opacity-80">
                  <span className="font-display text-lg font-extrabold">Mesa 11</span>
                  <span className="ml-2 text-base">1× Risoto de cogumelos</span>
                </div>
              </div>
              <h3 className="mt-6 font-display text-3xl font-extrabold tracking-[-0.02em]">A cozinha recebe</h3>
              <p className="mt-2 text-lg text-white/90">O pedido chega no painel com a mesa e um aviso sonoro. A observação vem em destaque, não num papel amassado.</p>
            </div>

            <div data-entra style={atraso(180)}>
              <div className="relative flex aspect-[4/5] flex-col justify-center gap-3 rounded-[24px] bg-goiabada p-6 md:p-7">
                <Pixels variante="c" tam={12} cor="bg-manga" className="absolute -right-3 -top-3" />
                <div className="animate-pulso rounded-[16px] bg-jabuticaba p-5">
                  <div className="flex items-center gap-3">
                    <Acento className="w-8 animate-aceno text-manga" />
                    <span className="font-display text-2xl font-extrabold">Mesa 9 pediu a conta</span>
                  </div>
                  <div className="mt-3 flex items-end justify-between">
                    <span className="text-base text-white/85">esperando há 1 min</span>
                    <span className="preco text-2xl font-bold">R$ 187,40</span>
                  </div>
                </div>
                <div className="rounded-[16px] bg-white/15 p-4">
                  <span className="font-display text-lg font-extrabold">Mesa 2</span>
                  <span className="ml-2 text-base text-white/90">Lasanha pronta pra levar</span>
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
        <AcentoReticula className="-right-[10vw] top-1/2 h-[60vh] w-[60vw] -translate-y-1/2 opacity-70" />
        <Grao suave />
        <div className="relative z-[2] mx-auto grid max-w-7xl items-center gap-12 px-5 md:grid-cols-[0.9fr_1.1fr] md:px-8">
          <div data-entra className="flex justify-center md:justify-start">
            <Acento className="w-[min(70vw,440px)] animate-aceno text-manga" />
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
              Cada item com foto, descrição e preço. Acabou o tiramisù? Um toque no painel e ele aparece como esgotado em todas as mesas.
            </p>
          </div>
          <div className="mt-14 grid auto-rows-[200px] grid-cols-2 gap-3 md:auto-rows-[260px] md:grid-cols-12 md:gap-4">
            {VITRINE.map((p, i) => (
              <figure key={p.nome} data-entra style={atraso(i * 70)} className={`group relative ${p.classe}`}>
                <div className="relative h-full overflow-hidden rounded-[20px] bg-jabuticaba-2">
                  <Image src={p.foto} alt={p.nome} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
                {i % 2 === 0 && <Pixels variante={i === 0 ? "a" : "c"} tam={i === 0 ? 16 : 11} cor="bg-manga" className="absolute -right-3 -top-3 z-[1]" />}
                <figcaption className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-[12px] bg-white px-3.5 py-2.5 text-jabuticaba">
                  <span className="truncate font-display text-base font-bold md:text-lg">{p.nome}</span>
                  <span className="preco shrink-0 text-base font-bold md:text-lg">{p.preco}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Preço: dois planos, dois campos de cor */}
      <section id="preco" className="grid md:grid-cols-12">
        <div className="relative isolate flex min-h-[72svh] flex-col overflow-hidden bg-manga p-8 text-jabuticaba md:col-span-7 md:p-14">
          <Grao suave />
          <h2 data-entra className="relative font-display text-[clamp(2.6rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.03em]">Mesa</h2>
          <p data-entra style={atraso(80)} className="relative mt-4 max-w-md text-lg md:text-xl">
            Até 15 mesas. Cardápio no tablet e no QR, painel da cozinha, chamar garçom e pedir a conta. Plaquinhas prontas pra imprimir.
          </p>
          <div className="relative mt-auto flex flex-wrap items-end justify-between gap-6 pt-12">
            <p className="preco text-[clamp(4rem,9vw,8rem)] font-extrabold leading-none tracking-[-0.04em]">
              R$ 149<span className="ml-2 font-sans text-xl font-semibold tracking-normal">por mês</span>
            </p>
            <Botao href="/entrar" cor="escuro">Criar a conta</Botao>
          </div>
        </div>
        <div className="relative isolate flex min-h-[72svh] flex-col overflow-hidden bg-[#2c0d24] p-8 text-white md:col-span-5 md:p-14">
          <Manchas variante="direita" />
          <Grao suave />
          <h2 data-entra className="relative font-display text-[clamp(2.6rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.03em]">Salão</h2>
          <p data-entra style={atraso(80)} className="relative mt-4 max-w-md text-lg md:text-xl">
            Mesas sem limite, tablets fixos em modo quiosque e mais de uma tela na cozinha. Pra casa cheia de sexta a domingo.
          </p>
          <div className="relative mt-auto flex flex-wrap items-end justify-between gap-6 pt-12">
            <p className="preco text-[clamp(3.4rem,6.5vw,6rem)] font-extrabold leading-none tracking-[-0.04em]">
              R$ 249<span className="ml-2 font-sans text-xl font-semibold tracking-normal">por mês</span>
            </p>
            <Botao href="#ao-vivo">Ver funcionando</Botao>
          </div>
        </div>
      </section>

      <footer className="relative isolate overflow-hidden px-5 pb-8 pt-28 md:px-8">
        <Manchas variante="baixo" />
        <Grao />
        <div className="relative z-[2] mx-auto max-w-7xl">
          <div className="grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
            <h2 data-entra className={`${titulo} max-w-2xl`}>Em uma tarde a sua casa está no ar.</h2>
            <div data-entra style={atraso(80)}><Botao href="/entrar">Quero no meu restaurante</Botao></div>
          </div>
          <Logo className="mt-20 text-[clamp(4.5rem,24vw,21rem)]" />
          <div className="mt-8 grid gap-4 text-base md:grid-cols-[1fr_auto_1fr] md:items-center">
            <span className="text-white/80">Cardápio e pedido direto da mesa</span>
            <span className="flex gap-6 font-semibold">
              <a href="#ao-vivo" className="link-linha hover:text-manga">Testar</a>
              <a href="#preco" className="link-linha hover:text-manga">Preço</a>
              <a href="/entrar" className="link-linha hover:text-manga">Entrar</a>
            </span>
            <span className="text-white/80 md:text-right">© 2026 Mesaí</span>
          </div>
          <p className="mt-10 text-sm leading-relaxed text-white/60">
            Fotos dos pratos de exemplo, com licença aberta:{" "}
            {creditos.map((c: { title: string; creator?: string | null; license?: string; page: string }, i: number) => (
              <span key={i}>
                <a href={c.page} className="underline decoration-white/30 hover:text-white" target="_blank" rel="noreferrer">{c.title}</a>
                {c.creator ? ` por ${c.creator}` : ""}{c.license ? `, ${c.license}` : ""}{i < creditos.length - 1 ? "; " : "."}
              </span>
            ))}
          </p>
        </div>
      </footer>
    </main>
  );
}
