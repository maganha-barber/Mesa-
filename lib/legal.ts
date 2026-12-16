/**
 * Dados de quem assina os Termos e a Política de privacidade.
 * Preencha antes de vender: enquanto um campo for null, a página mostra um aviso amarelo no lugar.
 */
export const EMPRESA = {
  marca: "Mesaí",
  razaoSocial: null as string | null, // ex.: "Mesaí Tecnologia Ltda." ou o nome do MEI
  documento: null as string | null, // CNPJ
  endereco: null as string | null, // endereço completo da sede
  email: null as string | null, // ex.: "contato@seudominio.com.br"
  emailPrivacidade: null as string | null, // ex.: "privacidade@seudominio.com.br" (pode ser o mesmo)
  encarregado: null as string | null, // nome de quem responde pelos dados pessoais (encarregado/DPO)
  foro: null as string | null, // cidade/UF do foro, ex.: "São Paulo/SP"
};

/** Muda sempre que o texto mudar de verdade: quem aceitou fica registrado com a versão. */
export const VERSAO_TERMOS = "2026-12-16";
export const VIGENCIA = "16 de dezembro de 2026";
