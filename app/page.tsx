import Image from "next/image";
import Link from "next/link";
import { Acento, Logo } from "@/components/Marca";
import { Entradas } from "@/components/Entradas";
import creditos from "@/public/fotos/credits.json";

const atraso = (ms: number) => ({ "--atraso": `${ms}ms` }) as React.CSSProperties;

export default function Home() {
  return (
    <main className="flex-1 overflow-x-clip">
      <Entradas />

      {/* Abertura: a marca enorme, a pergunta e a foto de uma mesa com QR */}
      <section className="bg-jabuticaba text-white">
        <nav className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-5 md:px-8">
          <Logo className="text-3xl" />
          <div className="ml-auto hidden items-center gap-6 text-base font-semibold md:flex">
            <a href="#ao-vivo" className="hover:text-manga">Testar</a>
            <a href="#como" className="hover:text-manga">Como funciona</a>
            <a href="#preco" className="hover:text-manga">Preço</a>
          </div>
          <Link href="/painel/demo" className="ml-auto rounded-[12px] bg-white px-4 py-2.5 font-display font-bold text-jabuticaba transition hover:bg-manga active:scale-95 md:ml-0">
            Ver o painel
          </Link>
        </nav>

        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <h1 className="sr-only">Mesaí: cardápio e pedido direto da mesa</h1>
          <div aria-hidden className="pt-10 md:pt-8">
            <Logo className="text-[clamp(5.5rem,29vw,27rem)]" />
          </div>
        </div>

        <div className="mx-auto grid max-w-7xl gap-10 px-5 pb-16 pt-4 md:grid-cols-[1fr_1.1fr] md:px-8 md:pb-24">
          <div className="self-start">
            <p data-entra className="font-display text-[clamp(2.2rem,4.6vw,3.9rem)] font-extrabold leading-[1] tracking-[-0.03em]">
              A água acabou?<br /> Pede daí.
            </p>
            <p data-entra style={atraso(80)} className="mt-5 max-w-[34rem] text-lg leading-relaxed text-white/85 md:text-xl">
              O cliente aponta a câmera pro QR da mesa, vê o cardápio com foto, pede e chama o garçom. O pedido cai na hora na cozinha. Ninguém fica de braço levantado.
            </p>
            <div data-entra style={atraso(160)} className="mt-8 flex flex-wrap gap-3">
              <a href="#ao-vivo" className="flex items-center gap-2.5 rounded-[12px] bg-manga px-6 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-95">
                <Acento className="w-6 text-jabuticaba" /> Fazer um pedido de teste
              </a>
              <a href="#preco" className="rounded-[12px] border-2 border-white/40 px-6 py-4 font-display text-lg font-bold transition hover:border-white active:scale-95">
                R$ 149 por mês
              </a>
            </div>
          </div>
          <div data-entra style={atraso(120)} className="relative aspect-[4/5] overflow-hidden rounded-[24px] md:aspect-[5/4]">
            <Image src="/fotos/qr-mesa.jpg" alt="Plaquinha com QR code sobre a mesa de um restaurante, ao lado de uma vela" fill priority
              sizes="(min-width: 768px) 46vw, 100vw" className="animate-deriva object-cover" />
          </div>
        </div>
      </section>

      {/* Ao vivo: o cardápio de verdade e a cozinha de verdade, lado a lado */}
      <section id="ao-vivo" className="scroll-mt-4 bg-loucca py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <div className="max-w-3xl">
            <h2 data-entra className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.03em]">
              Peça aqui. Veja chegar ali.
            </h2>
            <p data-entra style={atraso(80)} className="mt-4 text-lg md:text-xl">
              À esquerda é a mesa 7 da Cantina da Praça, um restaurante de exemplo. À direita, a tela da cozinha. Escolha um prato, mande, e veja o pedido aparecer em até 3 segundos. Aperte “Garçom” e o painel pisca.
            </p>
          </div>

          <div className="mt-12 grid items-start gap-8 lg:grid-cols-[400px_1fr]">
            <div data-entra className="mx-auto w-full max-w-[400px]">
              <div className="rounded-[44px] bg-jabuticaba p-3">
                <iframe src="/m/demo-7" title="Cardápio da mesa 7 (exemplo)" loading="lazy"
                  className="h-[720px] w-full rounded-[34px] bg-loucca" />
              </div>
              <p className="mt-3 text-center text-base text-tinta-2">No celular do cliente</p>
            </div>
            <div data-entra style={atraso(120)}>
              <div className="rounded-[28px] bg-[#1f0a1a] p-3">
                <iframe src="/painel/demo" title="Painel da cozinha (exemplo)" loading="lazy"
                  className="h-[720px] w-full rounded-[18px] bg-loucca" />
              </div>
              <p className="mt-3 text-center text-base text-tinta-2">No tablet da cozinha ou no computador do caixa</p>
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona: três momentos, em fotos de tamanhos diferentes */}
      <section id="como" className="scroll-mt-4 bg-white py-20 md:py-28">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <h2 data-entra className="max-w-2xl font-display text-[clamp(2.2rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.03em]">
            Do QR ao prato, sem aceno.
          </h2>
          <div className="mt-14 grid gap-10 md:grid-cols-12 md:gap-6">
            <figure data-entra className="md:col-span-5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[24px]">
                <Image src="/fotos/celular-mesa.jpg" alt="Cliente olhando o celular sentada à mesa de um restaurante" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
              </div>
              <figcaption className="mt-5">
                <span className="font-display text-2xl font-extrabold">O cliente pede</span>
                <p className="mt-2 max-w-md text-lg">Sem baixar app. A câmera lê o QR, o cardápio abre com a mesa certa, e cada prato tem foto, preço e campo pra observação.</p>
              </figcaption>
            </figure>
            <figure data-entra style={atraso(90)} className="md:col-span-4 md:mt-28">
              <div className="relative aspect-square overflow-hidden rounded-[24px]">
                <Image src="/fotos/forno.jpg" alt="Pizzaiolo diante de um forno a lenha aceso" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
              </div>
              <figcaption className="mt-5">
                <span className="font-display text-2xl font-extrabold">A cozinha recebe</span>
                <p className="mt-2 text-lg">O pedido aparece no painel com o número da mesa e apita. “Sem cebola” vem em destaque, não num papel amassado.</p>
              </figcaption>
            </figure>
            <figure data-entra style={atraso(180)} className="md:col-span-3 md:mt-56">
              <div className="relative aspect-[3/4] overflow-hidden rounded-[24px]">
                <Image src="/fotos/garcom.jpg" alt="Garçom carregando uma bandeja com bebidas" fill sizes="(min-width: 768px) 25vw, 100vw" className="object-cover" />
              </div>
              <figcaption className="mt-5">
                <span className="font-display text-2xl font-extrabold">O garçom leva</span>
                <p className="mt-2 text-lg">Ele só anda quando tem algo pra entregar ou alguém chamou. Menos volta no salão, mais mesa atendida.</p>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* O chamado: o acento vira botão */}
      <section className="bg-goiabada py-20 text-white md:py-28">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 md:grid-cols-[1fr_1.1fr] md:px-8">
          <div data-entra className="flex justify-center md:justify-start">
            <Acento className="w-[min(70vw,420px)] animate-aceno text-manga" />
          </div>
          <div>
            <h2 data-entra className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.03em]">
              O braço levantado virou botão.
            </h2>
            <p data-entra style={atraso(80)} className="mt-5 max-w-xl text-lg md:text-xl">
              “Chamar garçom” e “Pedir a conta” ficam sempre no pé da tela. O chamado aparece no painel com o número da mesa e há quanto tempo ela espera, até alguém marcar como atendido.
            </p>
            <ul data-entra style={atraso(160)} className="mt-8 space-y-3 text-lg md:text-xl">
              <li className="flex gap-3"><Acento className="mt-1.5 w-6 shrink-0 text-manga" /> Não duplica: apertar duas vezes não gera dois chamados.</li>
              <li className="flex gap-3"><Acento className="mt-1.5 w-6 shrink-0 text-manga" /> A conta já vem somada com tudo que a mesa pediu.</li>
              <li className="flex gap-3"><Acento className="mt-1.5 w-6 shrink-0 text-manga" /> Prato esgotou? Um toque no painel e ele some do cardápio.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Preço: dois planos, dois campos de cor */}
      <section id="preco" className="grid scroll-mt-4 md:grid-cols-12">
        <div className="flex min-h-[78svh] flex-col bg-manga p-8 text-jabuticaba md:col-span-7 md:p-14">
          <h2 data-entra className="font-display text-[clamp(2.6rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.03em]">Mesa</h2>
          <p data-entra style={atraso(80)} className="mt-4 max-w-md text-lg md:text-xl">
            Pra quem tem até 15 mesas. QR em todas, cardápio com foto, painel da cozinha, chamar garçom e pedir a conta. Plaquinhas prontas pra imprimir.
          </p>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-6 pt-12">
            <p className="preco text-[clamp(4rem,9vw,8rem)] font-extrabold leading-none tracking-[-0.04em]">
              R$ 149<span className="ml-2 font-sans text-xl font-semibold tracking-normal">por mês</span>
            </p>
            <Link href="/painel/demo" className="rounded-[12px] bg-jabuticaba px-6 py-4 font-display text-lg font-bold text-white transition hover:bg-jabuticaba-2 active:scale-95">
              Testar o painel
            </Link>
          </div>
        </div>
        <div className="flex min-h-[78svh] flex-col bg-jabuticaba p-8 text-white md:col-span-5 md:p-14">
          <h2 data-entra className="font-display text-[clamp(2.6rem,5vw,4.5rem)] font-extrabold leading-none tracking-[-0.03em]">Salão</h2>
          <p data-entra style={atraso(80)} className="mt-4 max-w-md text-lg md:text-xl">
            Mesas sem limite, tablets fixos em modo quiosque e mais de uma tela na cozinha. Pra casa cheia de sexta a domingo.
          </p>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-6 pt-12">
            <p className="preco text-[clamp(3.4rem,6.5vw,6rem)] font-extrabold leading-none tracking-[-0.04em]">
              R$ 249<span className="ml-2 font-sans text-xl font-semibold tracking-normal">por mês</span>
            </p>
            <a href="#ao-vivo" className="rounded-[12px] bg-manga px-6 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-95">
              Ver funcionando
            </a>
          </div>
        </div>
      </section>

      {/* Fecho: o salão cheio */}
      <section className="relative min-h-[80svh] overflow-hidden bg-jabuticaba text-white">
        <Image src="/fotos/salao.jpg" alt="Salão de restaurante cheio, com clientes nas mesas" fill sizes="100vw" className="animate-deriva object-cover brightness-[0.55]" />
        <div className="relative mx-auto flex min-h-[80svh] max-w-7xl items-end px-5 pb-16 md:px-8 md:pb-24">
          <div className="max-w-xl md:ml-auto">
            <h2 data-entra className="font-display text-[clamp(2.2rem,4.4vw,3.6rem)] font-extrabold leading-[1] tracking-[-0.03em]">
              Casa cheia, ninguém esperando.
            </h2>
            <p data-entra style={atraso(80)} className="mt-4 text-lg md:text-xl">
              Em uma tarde a casa já está no ar: você manda o cardápio, a gente cadastra, e as plaquinhas saem da sua impressora.
            </p>
            <a data-entra style={atraso(160)} href="#ao-vivo" className="mt-8 inline-flex items-center gap-2.5 rounded-[12px] bg-manga px-6 py-4 font-display text-lg font-bold text-jabuticaba transition hover:bg-[#ffbd26] active:scale-95">
              <Acento className="w-6 text-jabuticaba" /> Quero no meu restaurante
            </a>
          </div>
        </div>
      </section>

      <footer className="bg-jabuticaba px-5 pb-8 pt-16 text-white md:px-8">
        <div className="mx-auto max-w-7xl">
          <Logo className="text-[clamp(4rem,18vw,15rem)]" />
          <div className="mt-10 grid gap-4 text-base md:grid-cols-[1fr_auto_1fr] md:items-center">
            <span className="text-white/80">Cardápio e pedido direto da mesa</span>
            <span className="flex gap-6 font-semibold">
              <a href="#ao-vivo" className="hover:text-manga">Testar</a>
              <a href="#preco" className="hover:text-manga">Preço</a>
              <Link href="/painel/demo" className="hover:text-manga">Painel</Link>
            </span>
            <span className="text-white/80 md:text-right">© 2026 Mesaí</span>
          </div>
          <p className="mt-10 text-sm leading-relaxed text-white/70">
            Fotos de exemplo, com licença aberta:{" "}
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
