import "server-only";
import * as memoria from "./store-memoria";
import * as supa from "./store-supabase";
import { hasSupabase } from "./supabaseAdmin";

/** Com as chaves do Supabase no .env usa o banco de verdade; sem elas, o banco em memória (só pra desenvolver). */
const impl = (): typeof memoria => (hasSupabase() ? supa : memoria);

export { ApiError } from "./erros";

export const getTableView: typeof memoria.getTableView = (...a) => impl().getTableView(...a);
export const placeOrder: typeof memoria.placeOrder = (...a) => impl().placeOrder(...a);
export const callWaiter: typeof memoria.callWaiter = (...a) => impl().callWaiter(...a);
export const getPanelView: typeof memoria.getPanelView = (...a) => impl().getPanelView(...a);
export const setOrderStatus: typeof memoria.setOrderStatus = (...a) => impl().setOrderStatus(...a);
export const resolveCall: typeof memoria.resolveCall = (...a) => impl().resolveCall(...a);
export const setServiceFee: typeof memoria.setServiceFee = (...a) => impl().setServiceFee(...a);
export const setItemAvailable: typeof memoria.setItemAvailable = (...a) => impl().setItemAvailable(...a);
export const getRestaurantAccess: typeof memoria.getRestaurantAccess = (...a) => impl().getRestaurantAccess(...a);
export const isMember: typeof memoria.isMember = (...a) => impl().isMember(...a);
export const listMyRestaurants: typeof memoria.listMyRestaurants = (...a) => impl().listMyRestaurants(...a);
export const ordersSince: typeof memoria.ordersSince = (...a) => impl().ordersSince(...a);
export const setCouvert: typeof memoria.setCouvert = (...a) => impl().setCouvert(...a);
export const setTablePeople: typeof memoria.setTablePeople = (...a) => impl().setTablePeople(...a);
export const setTablePeopleByToken: typeof memoria.setTablePeopleByToken = (...a) => impl().setTablePeopleByToken(...a);
export const createRestaurant: typeof memoria.createRestaurant = (...a) => impl().createRestaurant(...a);
export const createCategory: typeof memoria.createCategory = (...a) => impl().createCategory(...a);
export const renameCategory: typeof memoria.renameCategory = (...a) => impl().renameCategory(...a);
export const deleteCategory: typeof memoria.deleteCategory = (...a) => impl().deleteCategory(...a);
export const moveCategory: typeof memoria.moveCategory = (...a) => impl().moveCategory(...a);
export const createItem: typeof memoria.createItem = (...a) => impl().createItem(...a);
export const updateItem: typeof memoria.updateItem = (...a) => impl().updateItem(...a);
export const deleteItem: typeof memoria.deleteItem = (...a) => impl().deleteItem(...a);
export const uploadPhoto: typeof memoria.uploadPhoto = (...a) => impl().uploadPhoto(...a);
export const closeTable: typeof memoria.closeTable = (...a) => impl().closeTable(...a);
export const moveTable: typeof memoria.moveTable = (...a) => impl().moveTable(...a);
export const setStaffPin: typeof memoria.setStaffPin = (...a) => impl().setStaffPin(...a);
export const staffByPin: typeof memoria.staffByPin = (...a) => impl().staffByPin(...a);
export const tablesWithStatus: typeof memoria.tablesWithStatus = (...a) => impl().tablesWithStatus(...a);
export const anotarPin: typeof memoria.anotarPin = (...a) => impl().anotarPin(...a);
export const setTema: typeof memoria.setTema = (...a) => impl().setTema(...a);
export const entrarNoRodizio: typeof memoria.entrarNoRodizio = (...a) => impl().entrarNoRodizio(...a);
export const setRodizio: typeof memoria.setRodizio = (...a) => impl().setRodizio(...a);
export const setInfoCasa: typeof memoria.setInfoCasa = (...a) => impl().setInfoCasa(...a);
export const dadosDoPagador: typeof memoria.dadosDoPagador = (...a) => impl().dadosDoPagador(...a);
export const listarCobrancas: typeof memoria.listarCobrancas = (...a) => impl().listarCobrancas(...a);
export const salvarCobranca: typeof memoria.salvarCobranca = (...a) => impl().salvarCobranca(...a);
export const cobrancaPorNsu: typeof memoria.cobrancaPorNsu = (...a) => impl().cobrancaPorNsu(...a);
export const marcarCobrancaPaga: typeof memoria.marcarCobrancaPaga = (...a) => impl().marcarCobrancaPaga(...a);
