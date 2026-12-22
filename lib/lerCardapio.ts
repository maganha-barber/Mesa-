/*
 * Transforma as palavras lidas numa foto de cardápio em categorias, pratos e preços. Só regras, sem IA.
 * Não fala com o navegador nem com o servidor, então dá pra testar sozinho.
 */

export interface Palavra { texto: string; x0: number; y0: number; x1: number; y1: number; conf: number }
export interface PratoLido { categoria: string; nome: string; descricao: string; precoCents: number | null; conferir: boolean }

interface Pedaco { palavras: Palavra[]; x0: number; x1: number; y0: number; y1: number }
interface Linha { texto: string; alt: number; y0: number; y1: number; conf: number; pior: number; precos: number[]; duvida: boolean }

const media = (v: number[]) => v.reduce((a, b) => a + b, 0) / (v.length || 1);
const mediana = (v: number[]) => (v.length ? [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] : 0);
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const letras = (s: string) => s.replace(/[^\p{L}]/gu, "");

const CONHECIDAS = new Set(("entrada entradas petisco petiscos porcao porcoes aperitivo aperitivos prato pratos principal principais executivo executivos salada saladas sopa sopas caldo caldos massa massas "
  + "risoto risotos carne carnes ave aves peixe peixes frango frangos frutos mar pizza pizzas doce doces salgada salgadas salgado salgados tradicional tradicionais especial especiais lanche lanches hamburguer hamburgueres burger burgers "
  + "sanduiche sanduiches hot dog dogs cachorro quente acompanhamento acompanhamentos guarnicao guarnicoes adicional adicionais bebida bebidas suco sucos refrigerante refrigerantes cerveja cervejas chope chopes vinho vinhos drink drinks "
  + "coquetel coqueteis dose doses destilado destilados cafe cafes cafeteria sobremesa sobremesas sorvete sorvetes acai pastel pasteis tapioca tapiocas crepe crepes omelete omeletes sushi sushis sashimi temaki temakis hossomaki uramaki "
  + "combinado combinados combo combos promocao promocoes infantil kids kid grelhado grelhados churrasco espeto espetos espetinho espetinhos vegetariano vegetarianos vegano veganos cafe manha almoco jantar alcoolicas alcoolicos nao com sem "
  + "frios quentes geladas de da do dos das e a la carte agua aguas milkshake milkshakes shake shakes marmita marmitas padaria bolo bolos torta tortas menu").split(" "));
const LIGACAO = new Set("de da do dos das e a la com sem nao carte".split(" "));

/** "38,90", "R$ 38", "3B,9O" → centavos. */
function lerPreco(txt: string, temCifrao: boolean): { cents: number; duvida: boolean } | null {
  const t = txt.replace(/[OoQ]/g, "0").replace(/[lI|]/g, "1").replace(/B/g, "8").replace(/S/g, "5").replace(/[-–—_=]+$/, "").replace(/[.,;:]+$/, "");
  const trocou = t.replace(/\D/g, "") !== txt.replace(/\D/g, "");
  let m = /^(\d{1,4})[.,](\d{2})$/.exec(t);
  if (m && /\d/.test(txt)) return { cents: Number(m[1]) * 100 + Number(m[2]), duvida: trocou };
  m = /^(\d{1,4})[.,]-?$/.exec(t);
  if (m && temCifrao) return { cents: Number(m[1]) * 100, duvida: trocou };
  if (temCifrao && /^\d{1,3}$/.test(t)) return { cents: Number(t) * 100, duvida: trocou };
  // a vírgula sumiu na leitura: "R$ 3890"
  if (temCifrao && /^\d{4,5}$/.test(t)) return { cents: Number(t), duvida: true };
  return null;
}
const CIFRAO = /^(?:R|r|K|A|P)?\s?[$§]|^R[S58s](?=\s?\d|$)/;

/** Separa os preços do fim da linha (ou espalhados, no caso de P / M / G) do resto do texto. */
function separarPrecos(palavras: Palavra[]) {
  const precos: number[] = [];
  const resto: Palavra[] = [];
  let duvida = false;
  for (let i = 0; i < palavras.length; i++) {
    const p = palavras[i];
    let t = p.texto.replace(/^[.·•…_\-–—:*~]+(?=[\dR$§])/, ""), cifrao = false;
    if (CIFRAO.test(t)) {
      cifrao = true;
      t = t.replace(CIFRAO, "");
      if (!t && palavras[i + 1]) t = palavras[++i].texto;
    }
    // "28, 90" lido em duas palavras
    if (/^\d{1,3}[.,]$/.test(t) && /^\d{2}$/.test(palavras[i + 1]?.texto ?? "")) t += palavras[++i].texto;
    // preço inteiro sem R$ ("Pudim ..... 15"): só no fim da linha e longe do nome
    const ultimo = i === palavras.length - 1, antes = resto.at(-1);
    const longe = antes ? p.x0 - antes.x1 > (p.y1 - p.y0) * 2.2 || /[.·…_]{2,}$/.test(antes.texto) : true;
    const v = lerPreco(t, cifrao || (ultimo && longe && /^\d{1,3}$/.test(t) && Number(t) >= 3));
    if (v && v.cents >= 50) { precos.push(v.cents); duvida ||= v.duvida || p.conf < 60; }
    else resto.push(p);
  }
  return { precos, resto, duvida };
}

/** Junta as palavras que estão na mesma altura e quebra onde tem um vão grande. */
function emPedacos(palavras: Palavra[], altura: number): Pedaco[] {
  const fileiras: Palavra[][] = [];
  for (const p of [...palavras].sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1)) {
    const cy = (p.y0 + p.y1) / 2;
    // compara com a vizinha mais perto na horizontal: aguenta linha um pouco torta
    const f = fileiras.slice(-12).reverse().find((l) => {
      const v = l.reduce((m, q) => (Math.abs(q.x0 - p.x0) < Math.abs(m.x0 - p.x0) ? q : m));
      const junto = Math.min(v.y1, p.y1) - Math.max(v.y0, p.y0);
      return junto > Math.min(v.y1 - v.y0, p.y1 - p.y0) * 0.5 || Math.abs((v.y0 + v.y1) / 2 - cy) < altura * 0.35;
    });
    if (f) f.push(p); else fileiras.push([p]);
  }
  const pedacos: Pedaco[] = [];
  for (const f of fileiras) {
    f.sort((a, b) => a.x0 - b.x0);
    let atual: Palavra[] = [];
    const fecha = () => { if (atual.length) pedacos.push(caixa(atual)); atual = []; };
    for (const p of f) {
      const ant = atual.at(-1);
      if (ant && p.x0 - ant.x1 > Math.max(p.y1 - p.y0, altura) * 1.6) fecha();
      atual.push(p);
    }
    fecha();
  }
  return juntarPrecos(pedacos, altura);
}
const caixa = (ps: Palavra[]): Pedaco => ({ palavras: ps, x0: Math.min(...ps.map((p) => p.x0)), x1: Math.max(...ps.map((p) => p.x1)), y0: Math.min(...ps.map((p) => p.y0)), y1: Math.max(...ps.map((p) => p.y1)) });
const mesmaAltura = (a: Pedaco, b: Pedaco) => {
  // compara as pontas que se encaram, não a linha inteira (foto torta)
  const [e, d] = a.x0 < b.x0 ? [a.palavras.at(-1)!, b.palavras[0]] : [b.palavras.at(-1)!, a.palavras[0]];
  return Math.min(e.y1, d.y1) - Math.max(e.y0, d.y0) > Math.min(e.y1 - e.y0, d.y1 - d.y0) * 0.3;
};
const soPreco = (p: Pedaco) => { const s = separarPrecos(p.palavras); return s.precos.length > 0 && letras(s.resto.map((q) => q.texto).join("")).length < 2; };

/** Preço alinhado à direita volta pro nome que está à esquerda dele, na mesma altura. */
function juntarPrecos(pedacos: Pedaco[], altura: number): Pedaco[] {
  const nomes = pedacos.filter((p) => !soPreco(p)), saida = [...nomes];
  for (const p of pedacos.filter(soPreco).sort((a, b) => a.x0 - b.x0)) {
    // o preço começa na mesma margem dos nomes: ele fica embaixo do nome, não ao lado (e o vizinho é de outra coluna)
    const naMargem = nomes.filter((n) => Math.abs(n.x0 - p.x0) < altura).length >= 3;
    const dono = naMargem ? undefined : nomes.filter((n) => n.x1 <= p.x0 + altura && mesmaAltura(n, p)).sort((a, b) => b.x1 - a.x1)[0];
    if (!dono) { saida.push(p); continue; }
    Object.assign(dono, caixa([...dono.palavras, ...p.palavras]));
  }
  return saida;
}

/** Cardápio em 2 ou 3 colunas: acha o corredor vazio entre elas. */
function emColunas(pedacos: Pedaco[], nivel = 0): Pedaco[][] {
  if (pedacos.length < 8 || nivel > 2) return [pedacos];
  const x0 = Math.min(...pedacos.map((p) => p.x0)), x1 = Math.max(...pedacos.map((p) => p.x1)), larg = x1 - x0;
  let melhor = { x: 0, cruza: Infinity };
  for (let x = x0 + larg * 0.2; x < x0 + larg * 0.8; x += larg / 120) {
    const esq = pedacos.filter((p) => p.x1 <= x).length, dir = pedacos.filter((p) => p.x0 >= x).length;
    const cruza = pedacos.length - esq - dir;
    if (Math.min(esq, dir) >= Math.max(3, pedacos.length * 0.2) && cruza < melhor.cruza) melhor = { x, cruza };
  }
  if (melhor.cruza > pedacos.length * 0.12) return [pedacos];
  const lado = (p: Pedaco) => (p.x0 + p.x1) / 2 < melhor.x;
  return [...emColunas(pedacos.filter(lado), nivel + 1), ...emColunas(pedacos.filter((p) => !lado(p)), nivel + 1)];
}

function limparTexto(s: string) {
  return s.replace(/[.·•…_]{2,}/g, " ").replace(/(?:\s[.·•…_\-–—~:*°'"|]+)+(?=\s|$)/g, (m) => (/[-–—]/.test(m) && m.trim().length === 1 ? m : " ")).replace(/\s+/g, " ")
    .replace(/^[^\p{L}\d(]+/u, "").replace(/^\d{1,3}\s?[.)\-–]\s*(?=\p{L})/u, "").replace(/[\s.·•…_\-–—:;,|~*$]+$/u, "").trim();
}
/** Nome todo em maiúscula vira "Filé à parmegiana". */
function arrumarCaixa(s: string) {
  const l = letras(s);
  const t = l.length > 3 && l === l.toUpperCase() ? s.toLowerCase() : s;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function paraLinha(p: Pedaco): Linha {
  const { precos, resto, duvida } = separarPrecos(p.palavras);
  const boas = resto.filter((q) => letras(q.texto).length > 0);
  return { texto: limparTexto(resto.map((q) => q.texto).join(" ")), alt: mediana((boas.length ? boas : p.palavras).map((q) => q.y1 - q.y0)), y0: p.y0, y1: p.y1, conf: media((boas.length ? boas : p.palavras).map((q) => q.conf)), pior: Math.min(...(boas.length ? boas : p.palavras).map((q) => q.conf)), precos, duvida };
}

const CONTATO = /(www\.|https?:|\.com|@|instagram|facebook|whats|telefone|\btel\b|\bcnpj\b|\brua\b|\bav\.|\bavenida\b|\(\d{2}\)|\d{4,5}-\d{4}|wi-?fi|\bsenha\b|taxa de servi|\bpre[cç]os? sujeit|imagens? (meramente )?ilustrativ)/i;

export function lerCardapio(lidas: Palavra[]): PratoLido[] {
  const palavras = lidas.filter((p) => p.texto.trim() && p.conf >= 25 && p.y1 > p.y0);
  if (!palavras.length) return [];
  const altura = mediana(palavras.map((p) => p.y1 - p.y0));
  const colunas = emColunas(emPedacos(palavras.filter((p) => p.y1 - p.y0 > altura * 0.3), altura));
  const linhas = colunas.map((c) => c.sort((a, b) => a.y0 + a.y1 - b.y0 - b.y1).map(paraLinha)
    .filter((l) => l.precos.length || ((letras(l.texto).length >= 3 || /\d\s?\p{L}{1,2}$/u.test(l.texto)) && l.conf >= 45 && !CONTATO.test(l.texto))));
  const todas = linhas.flat();
  const altBase = mediana(todas.filter((l) => l.precos.length && l.texto).map((l) => l.alt)) || mediana(todas.map((l) => l.alt));
  const comPreco = todas.filter((l) => l.precos.length);
  const nomes = comPreco.filter((l) => letras(l.texto).length > 3);
  const nomesEmMaiuscula = nomes.filter((l) => letras(l.texto) === letras(l.texto).toUpperCase()).length > nomes.length * 0.4;

  const conhecida = (t: string) => {
    const ps = semAcento(t).split(/[^a-z]+/).filter(Boolean);
    return ps.length > 0 && ps.length <= 6 && ps.every((p) => CONHECIDAS.has(p)) && ps.some((p) => !LIGACAO.has(p));
  };
  const ehTitulo = (l: Linha, prox?: Linha) => {
    if (l.precos.length || /\d/.test(l.texto) || l.alt < altBase * 0.88 || l.texto.length > 40 || l.texto.includes(",") || l.texto.split(" ").length > 6) return false;
    if (prox && prox.precos.length && !prox.texto) return false; // o preço vem sozinho embaixo: é nome de prato
    if (conhecida(l.texto)) return true;
    if (/^\p{Ll}/u.test(l.texto)) return false;
    const maiuscula = letras(l.texto) === letras(l.texto).toUpperCase();
    return l.alt >= altBase * 1.35 || (maiuscula && !nomesEmMaiuscula && letras(l.texto).length > 3);
  };

  // letra da descrição menor que a do nome: linha grande sem preço é um prato que teve o preço mal lido
  const altSolta = mediana(todas.filter((l) => !l.precos.length).map((l) => l.alt));
  const nomesComPrecoAoLado = nomes.length >= comPreco.length * 0.6 && altSolta < altBase * 0.93;
  const nomeSemPreco = (l: Linha) => nomesComPrecoAoLado && l.alt >= altBase * 0.95 && /^\p{Lu}/u.test(l.texto) && !/[,\d]/.test(l.texto) && letras(l.texto).length >= 4;

  const pratos: PratoLido[] = [];
  let categoria = "", ultimo: PratoLido | null = null, soltas: Linha[] = [];
  const descrever = () => {
    if (ultimo && soltas.length) ultimo.descricao = limparTexto([ultimo.descricao, ...soltas.map((l) => l.texto)].filter(Boolean).join(" ")).slice(0, 240);
    soltas = [];
  };
  const criar = (nome: string, descricao: string, l: Linha, conf: number) => {
    const n = arrumarCaixa(nome).slice(0, 80);
    ultimo = { categoria, nome: n, descricao: descricao.slice(0, 240), precoCents: l.precos[0] ?? null, conferir: l.duvida || (l.precos[0] ?? 0) % 100 !== 0 && ![0, 5, 9].includes(l.precos[0] % 10) || l.precos.length > 1 || conf < 72 || letras(n).length < 3 };
    pratos.push(ultimo);
  };
  for (const coluna of linhas) {
    descrever();
    ultimo = null;
    coluna.forEach((l, i) => {
      if (ehTitulo(l, coluna[i + 1])) { descrever(); ultimo = null; categoria = arrumarCaixa(l.texto).slice(0, 40); return; }
      if (!l.precos.length && nomeSemPreco(l)) { descrever(); criar(l.texto, "", l, 0); return; }
      if (!l.precos.length) { soltas.push(l); return; }
      if (letras(l.texto).length < 2) { // preço sozinho: o nome e a descrição vieram nas linhas de cima
        if (!soltas.length) return;
        const [nome, ...desc] = soltas;
        soltas = [];
        criar(nome.texto, desc.map((d) => d.texto).join(" "), l, nome.pior);
        return;
      }
      // "Massa fresca com ragu ... 62,90" embaixo do nome: a linha do preço é a descrição
      const acima = soltas.at(-1);
      if (acima && /^\p{Ll}/u.test(l.texto) && /^\p{Lu}/u.test(acima.texto)) {
        soltas.pop();
        descrever();
        criar(acima.texto, l.texto, l, acima.pior);
        return;
      }
      descrever();
      // "Filé (com fritas)" ou "Filé - com fritas" na mesma linha
      const m = /^(.{3,60}?)\s*(?:\((.{4,})\)|\s[-–—]\s(.{6,}))$/.exec(l.texto);
      criar(m ? m[1] : l.texto, m ? (m[2] ?? m[3]) : "", l, l.pior);
    });
  }
  descrever();
  // preço muito fora dos vizinhos ("R$ 12,90" lido como 112,90): pede pra olhar
  for (const c of new Set(pratos.map((p) => p.categoria))) {
    const daqui = pratos.filter((p) => p.categoria === c && p.precoCents), meio = mediana(daqui.map((p) => p.precoCents!));
    if (daqui.length >= 3) for (const p of daqui) if (p.precoCents! > meio * 4 || p.precoCents! < meio / 6) p.conferir = true;
  }
  return pratos;
}

/** "62,90", "62.90" ou "62" → 6290. Vazio ou lixo → NaN. */
export function centavos(txt: string) {
  const limpo = txt.replace(/[^\d,.]/g, "");
  if (!limpo) return NaN;
  const norm = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  return Math.round(Number(norm) * 100);
}
export const chaveDoNome = (s: string) => semAcento(s).replace(/[^a-z0-9]+/g, " ").trim();
