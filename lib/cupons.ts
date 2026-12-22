import "server-only";
import { ApiError } from "./erros";
import { PLANOS, type Cupom, type CupomAdmin, type Periodo } from "./planos";
import { guardar, lerGuardado, usosDosCupons } from "./store";

/* Cupons criados no admin. Ficam no banco (tabela guardados), nunca no código: o repositório é público. */
const CHAVE = "cupons";
type Guardado = Omit<CupomAdmin, "usos">;

/** Acento, espaço e maiúscula não importam: "pede daí" e "PEDEDAI" valem igual. */
const limpar = (c: unknown) => String(c ?? "").slice(0, 60).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "").toUpperCase();
const ler = async () => ((await lerGuardado(CHAVE)) as Guardado[] | null) ?? [];
/** Fim do dia em Brasília. */
const fimDoDia = (dia: string) => Date.parse(`${dia}T23:59:59.999-03:00`);

export async function listarCupons(): Promise<CupomAdmin[]> {
  const lista = await ler();
  const usos = await usosDosCupons(lista.map((c) => c.codigo));
  return lista.map((c) => ({ ...c, usos: usos[c.codigo] ?? 0 }));
}

const inteiro = (v: unknown, min: number, max: number, erro: string) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ApiError(erro);
  return n;
};

export async function criarCupom(b: Record<string, unknown>) {
  const codigo = limpar(b.codigo);
  if (!/^[A-Z0-9]{4,20}$/.test(codigo)) throw new ApiError("Código: de 4 a 20 letras e números, sem símbolo");
  if (b.tipo !== "dias" && b.tipo !== "desconto") throw new ApiError("Escolha dias grátis ou desconto");
  const maxDesconto = PLANOS.mesa.mensalCents - 100;
  const premio = b.tipo === "dias"
    ? { dias: inteiro(b.dias, 1, 365, "Dias grátis: de 1 a 365"), descontoCents: 0, meses: 0 }
    : { dias: 0, descontoCents: inteiro(b.descontoCents, 100, maxDesconto, `Desconto: de R$ 1 a R$ ${maxDesconto / 100}, pra não zerar o plano Mesa`), meses: inteiro(b.meses, 1, 24, "Meses de desconto: de 1 a 24") };
  const validoAte = b.validoAte ? String(b.validoAte) : null;
  if (validoAte && !(/^\d{4}-\d{2}-\d{2}$/.test(validoAte) && fimDoDia(validoAte) > Date.now())) throw new ApiError("A validade precisa ser de hoje em diante");
  const limite = b.limite ? inteiro(b.limite, 1, 100_000, "Limite de usos: um número a partir de 1") : null;
  const lista = await ler();
  if (lista.length >= 200) throw new ApiError("Apague cupons antigos antes de criar outro");
  if (lista.some((c) => c.codigo === codigo)) throw new ApiError("Já existe um cupom com esse código", 409);
  await guardar(CHAVE, [{ codigo, ...premio, validoAte, limite, ativo: true, criadoEm: new Date().toISOString() } satisfies Guardado, ...lista]);
}

export async function mudarCupom(codigo: string, ativo: boolean) {
  const lista = await ler();
  if (!lista.some((c) => c.codigo === codigo)) throw new ApiError("Cupom não encontrado", 404);
  await guardar(CHAVE, lista.map((c) => (c.codigo === codigo ? { ...c, ativo } : c)));
}
export async function apagarCupom(codigo: string) {
  await guardar(CHAVE, (await ler()).filter((c) => c.codigo !== codigo));
}

/** O cupom digitado, já conferido. Vencido, pausado ou esgotado não passa. */
export async function conferirCupom(digitado: unknown): Promise<Cupom> {
  const codigo = limpar(digitado);
  if (!codigo) throw new ApiError("Digite o cupom");
  const c = (await ler()).find((x) => x.codigo === codigo);
  if (!c) throw new ApiError("Esse cupom não existe. Confira as letras e os números.", 404);
  if (!c.ativo || (c.validoAte && fimDoDia(c.validoAte) < Date.now())) throw new ApiError("Esse cupom não está mais valendo.", 410);
  if (c.limite && ((await usosDosCupons([codigo]))[codigo] ?? 0) >= c.limite) throw new ApiError("Esse cupom já foi usado até o limite.", 410);
  return { codigo, dias: c.dias, descontoCents: c.descontoCents, meses: c.meses };
}

/** Pra criar a casa: sem cupom digitado, ou desconto no anual (só vale no mensal), segue sem. */
export async function cupomDoCadastro(digitado: unknown, periodo: Periodo): Promise<Cupom | null> {
  if (!String(digitado ?? "").trim()) return null;
  const c = await conferirCupom(digitado);
  return c.descontoCents && periodo === "anual" ? null : c;
}
