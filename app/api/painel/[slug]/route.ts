import { requirePanelAccess } from "@/lib/auth";
import { handle } from "@/lib/http";
import { validCategoryName, validCouvert, validItemInput, validPessoas, validServiceFee, validPin } from "@/lib/regras";
import {
  ApiError, createCategory, createItem, deleteCategory, deleteItem, getPanelView, moveCategory, renameCategory,
  resolveCall, setItemAvailable, setOrderStatus, setServiceFee, updateItem,
  closeTable, moveTable, setStaffPin, setCouvert, setTablePeople,
} from "@/lib/store";

const EDITA_CASA = new Set(["categoryCreate", "categoryRename", "categoryDelete", "categoryMove", "itemCreate", "itemUpdate", "itemDelete", "serviceFee", "staffPin", "couvert"]);

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    await requirePanelAccess(slug);
    return getPanelView(slug);
  });
}

export async function POST(req: Request, { params }: Ctx) {
  const { slug } = await params;
  return handle(async () => {
    const acesso = await requirePanelAccess(slug);
    const body = await req.json().catch(() => ({}));
    // O exemplo é aberto pra qualquer um testar pedidos, mas o cardápio e a taxa dele não mudam.
    if (acesso.isDemo && EDITA_CASA.has(String(body.action))) throw new ApiError("No restaurante de exemplo o cardápio não muda. Crie a sua casa pra editar.", 403);
    switch (body.action) {
      case "orderStatus":
        return setOrderStatus(slug, String(body.orderId), body.status, String(body.reason ?? ""));
      case "resolveCall":
        return resolveCall(slug, String(body.callId));
      case "itemAvailable":
        return setItemAvailable(slug, String(body.itemId), !!body.available);
      case "categoryCreate":
        return createCategory(slug, validCategoryName(body.name));
      case "categoryRename":
        return renameCategory(slug, String(body.id), validCategoryName(body.name));
      case "categoryDelete":
        return deleteCategory(slug, String(body.id));
      case "categoryMove":
        return moveCategory(slug, String(body.id), body.dir === -1 ? -1 : 1);
      case "itemCreate":
        return createItem(slug, validItemInput(body.item ?? {}));
      case "itemUpdate":
        return updateItem(slug, String(body.id), validItemInput(body.item ?? {}));
      case "itemDelete":
        return deleteItem(slug, String(body.id));
      case "serviceFee":
        return setServiceFee(slug, validServiceFee(body.value));
      case "couvert":
        return setCouvert(acesso.id, validCouvert(body.cents), !!body.on);
      case "tablePeople":
        return setTablePeople(acesso.id, String(body.tableId), validPessoas(body.people));
      case "tableClose":
        return closeTable(acesso.id, String(body.tableId));
      case "tableMove":
        return moveTable(acesso.id, String(body.from), String(body.to));
      case "staffPin":
        return setStaffPin(acesso.id, validPin(body.pin));
      default:
        throw new ApiError("Ação desconhecida");
    }
  });
}
