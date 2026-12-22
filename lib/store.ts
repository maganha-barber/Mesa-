import "server-only";
import * as memoria from "./store-memoria";
import * as supa from "./store-supabase";
import { hasSupabase } from "./supabaseAdmin";
import { ehTeste, noTeste } from "./testeServer";

/** Com as chaves do Supabase no .env usa o banco de verdade; sem elas, o banco em memória (só pra desenvolver). */
const impl = (): Omit<typeof memoria, "bancoDeTeste" | "comBanco" | "ID_DEMO"> => (hasSupabase() ? supa : memoria);

/** Funções que a casa de exemplo também usa: nela, cada visitante mexe só no teste dele. */
type DaCasa = "getTableView" | "placeOrder" | "callWaiter" | "getPanelView" | "setOrderStatus" | "resolveCall" | "setServiceFee" | "setItemAvailable" | "getRestaurantAccess" | "ordersSince" | "setCouvert" | "setTablePeople" | "setTablePeopleByToken" | "closeTable" | "moveTable" | "staffByPin" | "tablesWithStatus" | "entrarNoRodizio" | "mexerEstoque" | "listarCobrancas";
function daCasa<N extends DaCasa>(nome: N): (typeof memoria)[N] {
  type Fn = (...a: unknown[]) => Promise<unknown>;
  const chamar: Fn = (alvo, ...resto) => (ehTeste(alvo) ? noTeste(alvo, (a) => (memoria[nome] as Fn)(a, ...resto)) : (impl()[nome] as Fn)(alvo, ...resto));
  return chamar as (typeof memoria)[N];
}

export { ApiError } from "./erros";

export const getTableView = daCasa("getTableView");
export const placeOrder = daCasa("placeOrder");
export const callWaiter = daCasa("callWaiter");
export const getPanelView = daCasa("getPanelView");
export const setOrderStatus = daCasa("setOrderStatus");
export const resolveCall = daCasa("resolveCall");
export const setServiceFee = daCasa("setServiceFee");
export const setItemAvailable = daCasa("setItemAvailable");
export const getRestaurantAccess = daCasa("getRestaurantAccess");
export const isMember: typeof memoria.isMember = (...a) => impl().isMember(...a);
export const listMyRestaurants: typeof memoria.listMyRestaurants = (...a) => impl().listMyRestaurants(...a);
export const ordersSince = daCasa("ordersSince");
export const setCouvert = daCasa("setCouvert");
export const setTablePeople = daCasa("setTablePeople");
export const setTablePeopleByToken = daCasa("setTablePeopleByToken");
export const createRestaurant: typeof memoria.createRestaurant = (...a) => impl().createRestaurant(...a);
export const tirarCupom: typeof memoria.tirarCupom = (...a) => impl().tirarCupom(...a);
export const mudarPlano: typeof memoria.mudarPlano = (...a) => impl().mudarPlano(...a);
export const casaPorId: typeof memoria.casaPorId = (...a) => impl().casaPorId(...a);
export const transacaoUsada: typeof memoria.transacaoUsada = (...a) => impl().transacaoUsada(...a);
export const somarExtras: typeof memoria.somarExtras = (...a) => impl().somarExtras(...a);
export const entregarMesas: typeof memoria.entregarMesas = (...a) => impl().entregarMesas(...a);
export const tirarUltimaMesa: typeof memoria.tirarUltimaMesa = (...a) => impl().tirarUltimaMesa(...a);
export const criarMesas: typeof memoria.criarMesas = (...a) => impl().criarMesas(...a);
export const excluirConta: typeof memoria.excluirConta = (...a) => impl().excluirConta(...a);
export const createCategory: typeof memoria.createCategory = (...a) => impl().createCategory(...a);
export const renameCategory: typeof memoria.renameCategory = (...a) => impl().renameCategory(...a);
export const deleteCategory: typeof memoria.deleteCategory = (...a) => impl().deleteCategory(...a);
export const moveCategory: typeof memoria.moveCategory = (...a) => impl().moveCategory(...a);
export const createItem: typeof memoria.createItem = (...a) => impl().createItem(...a);
export const importarCardapio: typeof memoria.importarCardapio = (...a) => impl().importarCardapio(...a);
export const updateItem: typeof memoria.updateItem = (...a) => impl().updateItem(...a);
export const deleteItem: typeof memoria.deleteItem = (...a) => impl().deleteItem(...a);
export const uploadPhoto: typeof memoria.uploadPhoto = (...a) => impl().uploadPhoto(...a);
export const closeTable = daCasa("closeTable");
export const moveTable = daCasa("moveTable");
export const setStaffPin: typeof memoria.setStaffPin = (...a) => impl().setStaffPin(...a);
export const staffByPin = daCasa("staffByPin");
export const tablesWithStatus = daCasa("tablesWithStatus");
export const anotarPin: typeof memoria.anotarPin = (...a) => impl().anotarPin(...a);
export const setTema: typeof memoria.setTema = (...a) => impl().setTema(...a);
export const entrarNoRodizio = daCasa("entrarNoRodizio");
export const setRodizio: typeof memoria.setRodizio = (...a) => impl().setRodizio(...a);
export const setInfoCasa: typeof memoria.setInfoCasa = (...a) => impl().setInfoCasa(...a);
export const dadosDoPagador: typeof memoria.dadosDoPagador = (...a) => impl().dadosDoPagador(...a);
export const listarCobrancas = daCasa("listarCobrancas");
export const salvarCobranca: typeof memoria.salvarCobranca = (...a) => impl().salvarCobranca(...a);
export const cobrancaPorNsu: typeof memoria.cobrancaPorNsu = (...a) => impl().cobrancaPorNsu(...a);
export const marcarCobrancaPaga: typeof memoria.marcarCobrancaPaga = (...a) => impl().marcarCobrancaPaga(...a);
export const dadosDoAdmin: typeof memoria.dadosDoAdmin = (...a) => impl().dadosDoAdmin(...a);
export const liberarCasa: typeof memoria.liberarCasa = (...a) => impl().liberarCasa(...a);
export const casasPraLembrete: typeof memoria.casasPraLembrete = (...a) => impl().casasPraLembrete(...a);
export const marcarLembrete: typeof memoria.marcarLembrete = (...a) => impl().marcarLembrete(...a);
export const salvarIngrediente: typeof memoria.salvarIngrediente = (...a) => impl().salvarIngrediente(...a);
export const apagarIngrediente: typeof memoria.apagarIngrediente = (...a) => impl().apagarIngrediente(...a);
export const mexerEstoque = daCasa("mexerEstoque");
export const salvarReceita: typeof memoria.salvarReceita = (...a) => impl().salvarReceita(...a);
export const salvarLead: typeof memoria.salvarLead = (...a) => impl().salvarLead(...a);
export const listarLeads: typeof memoria.listarLeads = (...a) => impl().listarLeads(...a);
export const mudarLead: typeof memoria.mudarLead = (...a) => impl().mudarLead(...a);
export const apagarLead: typeof memoria.apagarLead = (...a) => impl().apagarLead(...a);
export const limparLeads: typeof memoria.limparLeads = (...a) => impl().limparLeads(...a);
export const contarEvento: typeof memoria.contarEvento = (...a) => impl().contarEvento(...a);
export const contagens: typeof memoria.contagens = (...a) => impl().contagens(...a);
export const lerGuardado: typeof memoria.lerGuardado = (...a) => impl().lerGuardado(...a);
export const usosDosCupons: typeof memoria.usosDosCupons = (...a) => impl().usosDosCupons(...a);
export const guardar: typeof memoria.guardar = (...a) => impl().guardar(...a);
