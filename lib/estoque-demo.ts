import type { Unidade } from "./estoque";

/** Estoque da casa de exemplo (Cantina da Praça). O mesmo está no fim de supabase/migracao-15-estoque.sql. */
export const ESTOQUE_DEMO: { name: string; unit: Unidade; qty: number; minQty: number }[] = [
  { name: "Massa fresca", unit: "kg", qty: 8, minQty: 2 },
  { name: "Molho de tomate", unit: "l", qty: 6, minQty: 1.5 },
  { name: "Carne moída", unit: "kg", qty: 5, minQty: 1 },
  { name: "Queijo muçarela", unit: "kg", qty: 4, minQty: 1 },
  { name: "Parmesão", unit: "kg", qty: 2, minQty: 0.5 },
  { name: "Creme de leite", unit: "l", qty: 4, minQty: 1 },
  { name: "Arroz arbóreo", unit: "kg", qty: 5, minQty: 1 },
  { name: "Cogumelos", unit: "kg", qty: 1.2, minQty: 0.5 },
  { name: "Filé de frango", unit: "un", qty: 30, minQty: 8 },
  { name: "Pão italiano", unit: "un", qty: 20, minQty: 5 },
  { name: "Tomate", unit: "kg", qty: 4, minQty: 1 },
  { name: "Batata", unit: "kg", qty: 10, minQty: 2 },
  { name: "Bolinho de bacalhau", unit: "un", qty: 60, minQty: 12 },
  { name: "Água sem gás", unit: "un", qty: 48, minQty: 12 },
  { name: "Água com gás", unit: "un", qty: 10, minQty: 12 },
  { name: "Refrigerante lata", unit: "un", qty: 48, minQty: 12 },
  { name: "Laranja", unit: "un", qty: 40, minQty: 10 },
  { name: "Chope", unit: "l", qty: 50, minQty: 10 },
  { name: "Tiramisù", unit: "un", qty: 12, minQty: 3 },
  { name: "Petit gâteau", unit: "un", qty: 12, minQty: 3 },
  { name: "Sorvete de creme", unit: "l", qty: 3, minQty: 0.5 },
];

/** Prato → [ingrediente, quanto vai numa porção]. */
export const RECEITAS_DEMO: Record<string, [string, number][]> = {
  "Bruschetta": [["Pão italiano", 1], ["Tomate", 0.15]],
  "Batata rústica": [["Batata", 0.4]],
  "Bolinho de bacalhau": [["Bolinho de bacalhau", 6]],
  "Massa do seu jeito": [["Massa fresca", 0.2]],
  "Fettuccine Alfredo": [["Massa fresca", 0.2], ["Creme de leite", 0.15], ["Parmesão", 0.04]],
  "Lasanha à bolonhesa": [["Massa fresca", 0.15], ["Carne moída", 0.15], ["Molho de tomate", 0.15], ["Queijo muçarela", 0.08]],
  "Risoto de cogumelos": [["Arroz arbóreo", 0.1], ["Cogumelos", 0.12], ["Parmesão", 0.03]],
  "Frango à parmegiana": [["Filé de frango", 1], ["Molho de tomate", 0.1], ["Queijo muçarela", 0.08], ["Massa fresca", 0.1]],
  "Strogonoff": [["Cogumelos", 0.08], ["Creme de leite", 0.1], ["Batata", 0.1]],
  "Hambúrguer da casa": [["Carne moída", 0.18], ["Queijo muçarela", 0.04], ["Batata", 0.2]],
  "Água sem gás": [["Água sem gás", 1]],
  "Água com gás": [["Água com gás", 1]],
  "Refrigerante lata": [["Refrigerante lata", 1]],
  "Suco natural": [["Laranja", 4]],
  "Chope Pilsen": [["Chope", 0.3]],
  "Tiramisù": [["Tiramisù", 1]],
  "Petit gâteau": [["Petit gâteau", 1], ["Sorvete de creme", 0.08]],
};
