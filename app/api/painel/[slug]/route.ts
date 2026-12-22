import { lerTema } from "@/lib/tema";
import { requirePanelAccess, requirePanelAtivo } from "@/lib/auth";
import { corpo, handle } from "@/lib/http";
import { validCategoryName, validCouvert, validImportacao, validItemInput, validInfoCasa, validPessoas, validRodizio, validServiceFee, validPin } from "@/lib/regras";
import {
  ApiError, createCategory, createItem, importarCardapio, deleteCategory, deleteItem, getPanelView, moveCategory, renameCategory,
  resolveCall, setItemAvailable, setOrderStatus, setServiceFee, updateItem,
  closeTable, moveTable, setStaffPin, setCouvert, setTablePeople, setTema, setRodizio, setInfoCasa,
  salvarIngrediente, apagarIngrediente, mexerEstoque, salvarReceita,
} from "@/lib/store";
import { validDelta, validIngrediente, validReceita } from "@/lib/estoque-regras";

const EDITA_CASA = new Set(["categoryCreate", "categoryRename", "categoryDelete", "categoryMove", "itemCreate", "cardapioImportar", "itemUpdate", "itemDelete", "serviceFee", "staffPin", "couvert", "tema", "rodizio", "casaInfo", "ingredienteSalvar", "ingredienteApagar", "receita"]);

type Ctx = { params: Promise<{ slug: string }> };

/** Os ids são uuid; qualquer outra coisa nem chega no banco. */
const id = (v: unknown) => {
  const s = String(v ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) throw new ApiError("Não encontrado", 404);
  return s;
};

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const { travada } = await requirePanelAccess(slug);
    const view = await getPanelView(slug);
    // travada: vai só o que a tela de pagamento precisa
    return travada ? { ...view, tables: [], categories: [], items: [], orders: [], openCalls: [], ingredientes: [] } : view;
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAtivo(slug);
    const body = await corpo(req);
    // O exemplo é aberto pra qualquer um testar pedidos, mas o cardápio e a taxa dele não mudam.
    if (acesso.isDemo && EDITA_CASA.has(String(body.action))) throw new ApiError("No restaurante de exemplo o cardápio não muda. Crie a sua casa pra editar.", 403);
    switch (body.action) {
      case "orderStatus":
        return setOrderStatus(slug, id(body.orderId), body.status, String(body.reason ?? ""));
      case "resolveCall":
        return resolveCall(slug, id(body.callId));
      case "itemAvailable":
        return setItemAvailable(slug, id(body.itemId), !!body.available);
      case "categoryCreate":
        return createCategory(slug, validCategoryName(body.name));
      case "categoryRename":
        return renameCategory(slug, id(body.id), validCategoryName(body.name));
      case "categoryDelete":
        return deleteCategory(slug, id(body.id));
      case "categoryMove":
        return moveCategory(slug, id(body.id), body.dir === -1 ? -1 : 1);
      case "cardapioImportar":
        return importarCardapio(slug, validImportacao(body.itens));
      case "itemCreate":
        return createItem(slug, validItemInput(body.item ?? {}));
      case "itemUpdate":
        return updateItem(slug, id(body.id), validItemInput(body.item ?? {}));
      case "itemDelete":
        return deleteItem(slug, id(body.id));
      case "serviceFee":
        return setServiceFee(slug, validServiceFee(body.value));
      case "casaInfo":
        return setInfoCasa(acesso.id, validInfoCasa(body.info));
      case "rodizio":
        return setRodizio(acesso.id, validRodizio(body.rodizio));
      case "tema": {
        // null volta pras cores do Mesaí
        if (body.tema === null) return setTema(acesso.id, null);
        const tema = lerTema(body.tema);
        if (!tema) throw new ApiError("Cor inválida");
        return setTema(acesso.id, tema);
      }
      case "couvert":
        return setCouvert(acesso.id, validCouvert(body.cents), !!body.on);
      case "tablePeople":
        return setTablePeople(acesso.id, id(body.tableId), validPessoas(body.people));
      case "tableClose":
        return closeTable(acesso.id, id(body.tableId));
      case "tableMove":
        return moveTable(acesso.id, id(body.from), id(body.to));
      // estoque (no exemplo só dá pra repor: a lista e as receitas ficam como estão)
      case "ingredienteSalvar":
        return salvarIngrediente(acesso.id, body.id ? id(body.id) : null, validIngrediente(body.ingrediente ?? {}));
      case "ingredienteApagar":
        return apagarIngrediente(acesso.id, id(body.id));
      case "ingredienteMexer":
        return mexerEstoque(acesso.id, id(body.id), validDelta(body.delta));
      case "receita":
        return salvarReceita(acesso.id, id(body.itemId), validReceita(body.receita));
      case "staffPin":
        return setStaffPin(acesso.id, validPin(body.pin));
      default:
        throw new ApiError("Ação desconhecida");
    }
  });
}
