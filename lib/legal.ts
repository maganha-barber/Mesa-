/**
 * Dados de quem assina os Termos e a Política de privacidade.
 * Preencha antes de vender: enquanto um campo for null, a página mostra um aviso amarelo no lugar.
 */
export const EMPRESA = {
  marca: "Mesaí",
  razaoSocial: "Luiz Paulo Moreno Ragi" as string | null, // troque pela razão social quando abrir o CNPJ
  tipoDocumento: "CPF" as "CPF" | "CNPJ", // passa pra "CNPJ" quando abrir a empresa
  documento: "133.531.006-10" as string | null,
  endereco: null as string | null, // endereço completo da sede
  email: "lpmragi@gmail.com" as string | null,
  emailPrivacidade: null as string | null, // vazio = usa o mesmo e-mail de contato
  whatsapp: "(35) 98887-7102" as string | null,
  encarregado: "Luiz Paulo Moreno Ragi" as string | null, // quem responde pelos dados pessoais (encarregado/DPO)
  foro: null as string | null, // cidade/UF do foro, ex.: "São Paulo/SP"
};

/** Muda sempre que o texto mudar de verdade: quem aceitou fica registrado com a versão. */
export const VERSAO_TERMOS = "2026-12-16.2";
export const VIGENCIA = "16 de dezembro de 2026";
