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
export const setItemAvailable: typeof memoria.setItemAvailable = (...a) => impl().setItemAvailable(...a);
export const getRestaurantAccess: typeof memoria.getRestaurantAccess = (...a) => impl().getRestaurantAccess(...a);
export const isMember: typeof memoria.isMember = (...a) => impl().isMember(...a);
export const listMyRestaurants: typeof memoria.listMyRestaurants = (...a) => impl().listMyRestaurants(...a);
export const createRestaurant: typeof memoria.createRestaurant = (...a) => impl().createRestaurant(...a);
