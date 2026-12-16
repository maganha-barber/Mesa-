import Image from "next/image";
import { Acento } from "@/components/Marca";

/**
 * O produto na primeira tela: o tablet deitado na mesa com o cardápio do Mesaí,
 * desenhado em HTML (o mesmo layout da tela de verdade), e os avisos que a cozinha recebe em volta.
 */
const CATS = ["Entradas", "Pratos", "Bebidas", "Sobremesas"];
const PRATOS = [
  { nome: "Bruschetta", desc: "Tomate, manjericão e azeite", preco: "R$ 28,90", foto: "/fotos/bruschetta.jpg" },
  { nome: "Batata rústica", desc: "Alecrim e maionese da casa", preco: "R$ 32,90", foto: "/fotos/batata.webp" },
  { nome: "Bolinho de bacalhau", desc: "6 unidades", preco: "R$ 39,90", foto: "/fotos/bolinho.jpg" },
  { nome: "Lasanha à bolonhesa", desc: "Massa fresca e ragu", preco: "R$ 62,90", foto: "/fotos/lasanha.jpg" },
];

export function TabletHero() {
  return (
    <div className="relative mx-auto w-[640px] max-w-none max-sm:ml-[0px] max-sm:[zoom:0.7] sm:w-full sm:max-w-[640px]" role="img" aria-label="Cardápio do Mesaí aberto num tablet na mesa">
      {/* o tablet */}
      <div className="relative z-10 rounded-[28px] bg-[#140510] p-[11px] shadow-[0_50px_90px_-35px_rgba(0,0,0,0.75)] ring-1 ring-white/10">
        <div className="aspect-[16/10.5] overflow-hidden rounded-[18px] bg-loucca text-jabuticaba">
          {/* barra de cima */}
          <div className="flex items-center gap-2 bg-jabuticaba px-3 py-2 text-white">
            <span className="font-display text-[13px] font-extrabold leading-none">Cantina da Praça</span>
            <span className="flex items-center gap-1 rounded-[6px] bg-manga px-1.5 py-1 font-display text-[10px] font-extrabold text-jabuticaba">
              <Acento className="w-2.5" /> Mesa 7
            </span>
            <span className="ml-1 h-6 flex-1 rounded-[6px] bg-jabuticaba-2" />
            <span className="flex items-center gap-1 rounded-[6px] bg-goiabada px-2 py-1.5 font-display text-[10px] font-bold">
              <Acento className="w-3 animate-aceno text-manga" /> Garçom a caminho
            </span>
            <span className="rounded-[6px] bg-white px-2 py-1.5 font-display text-[10px] font-bold text-jabuticaba">Pedir a conta</span>
            <span className="flex items-center gap-1.5 rounded-[6px] bg-manga px-2 py-1.5 font-display text-[10px] font-bold text-jabuticaba">
              Meu pedido <span className="preco">R$ 71,80</span>
            </span>
          </div>
          <div className="grid h-full grid-cols-[22%_1fr]">
            {/* categorias */}
            <div className="space-y-1 bg-jabuticaba-2 p-1.5">
              {CATS.map((c, i) => (
                <div key={c} className={`flex items-center gap-1.5 rounded-[7px] px-2 py-2.5 font-display text-[11px] font-bold ${i === 0 ? "bg-manga text-jabuticaba" : "text-white"}`}>
                  <Acento className={`w-3 shrink-0 ${i === 0 ? "text-jabuticaba" : "text-white/25"}`} /> {c}
                </div>
              ))}
            </div>
            {/* pratos */}
            <div className="p-2.5">
              <div className="font-display text-[15px] font-extrabold">Entradas</div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {PRATOS.map((p) => (
                  <div key={p.nome} className="flex overflow-hidden rounded-[8px] bg-white">
                    <div className="relative aspect-square w-[42%] shrink-0">
                      <Image src={p.foto} alt="" fill sizes="120px" className="object-cover" priority />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col p-1.5">
                      <div className="truncate font-display text-[10.5px] font-bold leading-tight">{p.nome}</div>
                      <div className="truncate text-[8.5px] text-tinta-2">{p.desc}</div>
                      <div className="mt-auto flex items-center justify-between">
                        <span className="preco text-[10.5px] font-bold">{p.preco}</span>
                        <span className="rounded-[4px] bg-manga px-1 py-0.5 font-display text-[8px] font-bold">+ Adicionar</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* o suporte */}
      <div aria-hidden className="mx-auto -mt-1 h-10 w-[34%] rounded-b-[10px] bg-gradient-to-b from-[#1d0818] to-[#2b0d24]" />
      <div aria-hidden className="mx-auto h-2.5 w-[52%] rounded-full bg-black/40 blur-[3px]" />

      {/* avisos que chegam na cozinha */}
      <div className="aviso-hero aviso-1 absolute -left-3 top-[12%] z-20 flex items-center gap-3 rounded-[14px] bg-white py-2.5 pl-3 pr-4 text-jabuticaba shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] sm:-left-12">
        <span className="flex size-9 items-center justify-center rounded-[10px] bg-[#fff3d6]"><Acento className="w-5 text-manga-escura" /></span>
        <span className="leading-tight"><b className="font-display">Mesa 7</b><br /><span className="text-sm">pediu 2 chopes</span></span>
      </div>
      <div className="aviso-hero aviso-2 absolute right-[36%] top-[44%] z-20 flex items-center gap-3 rounded-[14px] bg-goiabada py-2.5 pl-3 pr-4 text-white shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] sm:-right-10">
        <span className="flex size-9 items-center justify-center rounded-[10px] bg-white/15"><Acento className="w-5 animate-aceno text-manga" /></span>
        <span className="leading-tight"><b className="font-display">Mesa 3</b><br /><span className="text-sm">chamou o garçom</span></span>
      </div>
      <div className="aviso-hero aviso-3 absolute -left-2 bottom-[10%] z-20 flex items-center gap-3 rounded-[14px] bg-manga py-2.5 pl-3 pr-4 text-jabuticaba shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] sm:-left-8">
        <span className="flex size-9 items-center justify-center rounded-[10px] bg-jabuticaba font-display font-extrabold text-manga">✓</span>
        <span className="leading-tight"><b className="font-display">Lasanha pronta</b><br /><span className="text-sm">levar na mesa 12</span></span>
      </div>
    </div>
  );
}
