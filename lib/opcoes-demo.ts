import type { OpcoesPrato } from "./opcoes";

const v = (id: string, name: string, priceCents: number) => ({ id, name, priceCents, available: true });
const o = (id: string, name: string, priceCents = 0) => ({ id, name, priceCents, available: true });

/** Exemplos do restaurante de demonstração, pelo nome do prato. O SQL da migração usa o mesmo conteúdo. */
export const OPCOES_DEMO: Record<string, OpcoesPrato> = {
  "Refrigerante lata": {
    variantLabel: "Sabor",
    variants: [v("coca", "Coca-Cola", 790), v("coca-zero", "Coca-Cola sem açúcar", 790), v("guarana", "Guaraná Antarctica", 690), v("fanta", "Fanta laranja", 690), v("sprite", "Sprite", 690)],
    groups: [{ id: "gelo", name: "Copo com", min: 0, max: 2, repetir: false, gratis: 0, porVariacao: {}, options: [o("gelo", "Gelo"), o("limao", "Limão")] }],
  },
  "Suco natural": {
    variantLabel: "Sabor",
    variants: [v("laranja", "Laranja", 1190), v("limao", "Limão", 1090), v("abacaxi", "Abacaxi com hortelã", 1290)],
    groups: [{ id: "acucar", name: "Como prefere", min: 1, max: 1, repetir: false, gratis: 0, porVariacao: {}, options: [o("com", "Com açúcar"), o("sem", "Sem açúcar"), o("adocante", "Com adoçante")] }],
  },
  "Chope Pilsen": {
    variantLabel: "Tamanho",
    variants: [v("300", "300 ml", 1290), v("500", "500 ml", 1890)],
    groups: [],
  },
  "Batata rústica": {
    variantLabel: "",
    variants: [],
    groups: [{ id: "adicionais", name: "Adicionais", min: 0, max: 3, repetir: false, gratis: 0, porVariacao: {}, options: [o("cheddar", "Cheddar", 500), o("bacon", "Bacon", 600), o("parmesao", "Parmesão ralado", 400)] }],
  },
  "Massa do seu jeito": {
    variantLabel: "Tamanho",
    variants: [v("ind", "Individual", 4490), v("dois", "Pra dois", 7990)],
    groups: [
      { id: "massa", name: "Massa", min: 1, max: 1, repetir: false, gratis: 0, porVariacao: {}, options: [o("fettuccine", "Fettuccine"), o("penne", "Penne"), o("espaguete", "Espaguete"), o("nhoque", "Nhoque de batata", 400)] },
      { id: "molho", name: "Molho", min: 1, max: 1, repetir: false, gratis: 0, porVariacao: { dois: { min: 1, max: 2 } }, options: [o("bolonhesa", "Bolonhesa"), o("queijos", "Quatro queijos"), o("pomodoro", "Pomodoro"), o("alfredo", "Alfredo")] },
      { id: "extra", name: "Adicionais", min: 0, max: 4, repetir: true, gratis: 0, porVariacao: {}, options: [o("frango", "Frango grelhado", 800), o("bacon", "Bacon", 600), o("cogumelos", "Cogumelos", 700), o("parmesao", "Parmesão extra", 400)] },
    ],
  },
};
