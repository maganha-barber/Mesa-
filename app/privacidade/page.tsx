import Link from "next/link";
import { L, PaginaLegal, S, T, V } from "@/components/legal/PaginaLegal";
import { EMPRESA } from "@/lib/legal";

export const metadata = { title: "Política de privacidade · Mesaí", description: "Quais dados o Mesaí trata, para quê, com quem compartilha e como exercer os seus direitos pela LGPD." };

const SECOES: [string, string][] = [
  ["quem", "Quem cuida dos dados"],
  ["para-quem", "Para quem é esta política"],
  ["papeis", "Quem decide sobre cada dado"],
  ["coletados", "Quais dados tratamos"],
  ["finalidades", "Para que usamos e com qual base legal"],
  ["aparelho", "Cookies e o que fica guardado no aparelho"],
  ["compartilhamento", "Com quem compartilhamos"],
  ["internacional", "Dados fora do Brasil"],
  ["prazos", "Por quanto tempo guardamos"],
  ["seguranca", "Como protegemos"],
  ["incidentes", "Se algo der errado"],
  ["direitos", "Os seus direitos e como pedir"],
  ["menores", "Crianças e adolescentes"],
  ["automatizadas", "Decisões automáticas e publicidade"],
  ["mudancas", "Mudanças nesta política"],
  ["contato", "Fale com a gente"],
];
const n = (id: string) => SECOES.findIndex(([s]) => s === id) + 1;
const Sec = ({ id, children }: { id: string; children: React.ReactNode }) => <S id={id} n={n(id)} titulo={SECOES[n(id) - 1][1]}>{children}</S>;
const emailPriv = EMPRESA.emailPrivacidade ?? EMPRESA.email;

export default function Privacidade() {
  return (
    <PaginaLegal
      titulo="Política de privacidade"
      outro={{ href: "/termos", nome: "Termos de uso" }}
      secoes={SECOES}
      resumo={[
        "Quem pede pela mesa não precisa dar nome, CPF, e-mail nem criar conta.",
        "Do restaurante, guardamos os dados da conta e de quem paga a assinatura.",
        "O número do cartão fica com a empresa de pagamento. O Mesaí nunca vê.",
        "Não vendemos dados, não usamos anúncios e não colocamos rastreadores de propaganda.",
        "Os pedidos de cada mesa são do restaurante. O Mesaí só guarda para o serviço funcionar.",
        `Para ver, corrigir ou apagar os seus dados, escreva para ${emailPriv ?? "o e-mail de privacidade"}.`,
      ]}
    >
      <Sec id="quem">
        <p>
          Esta política explica como o Mesaí trata dados pessoais, seguindo a Lei Geral de Proteção de Dados Pessoais (LGPD, Lei
          13.709/2018) e o Marco Civil da Internet (Lei 12.965/2014).
        </p>
        <L itens={[
          <>Responsável: <V valor={EMPRESA.razaoSocial} falta="razão social" />, {EMPRESA.tipoDocumento} <V valor={EMPRESA.documento} falta={EMPRESA.tipoDocumento} />, com endereço em <V valor={EMPRESA.endereco} falta="endereço" />.</>,
          <>Encarregado pelo tratamento de dados pessoais (DPO): <V valor={EMPRESA.encarregado} falta="nome do encarregado" />.</>,
          <>Contato sobre privacidade: <V valor={emailPriv} falta="e-mail de privacidade" />.</>,
        ]} />
      </Sec>

      <Sec id="para-quem">
        <p>Ela vale para três grupos de pessoas:</p>
        <L itens={[
          <><b>Restaurantes:</b> o responsável pela conta, quem paga a assinatura e a equipe que usa o painel.</>,
          <><b>Clientes da mesa:</b> quem usa o cardápio no tablet ou no celular pelo QR para pedir, chamar o garçom ou ver a conta.</>,
          <><b>Visitantes do site:</b> quem navega pela página do Mesaí ou testa a demonstração.</>,
        ]} />
      </Sec>

      <Sec id="papeis">
        <p>A LGPD separa quem decide sobre os dados (controlador) de quem trata em nome de outro (operador).</p>
        <L itens={[
          <>Nos dados da conta, da assinatura e do site, o <b>Mesaí é o controlador</b>.</>,
          <>Nos pedidos, observações, número de pessoas e chamados feitos nas mesas, o <b>controlador é o restaurante</b> onde a pessoa está. O Mesaí é o <b>operador</b>: guarda e mostra esses dados para o restaurante, só para o serviço funcionar.</>,
        ]} />
        <p>
          Por isso, quem pediu num restaurante e quer saber o que foi feito com o pedido pode procurar o próprio restaurante. Se escrever
          para a gente, encaminhamos ao restaurante e ajudamos a responder.
        </p>
      </Sec>

      <Sec id="coletados">
        <p><b>Do restaurante</b></p>
        <T cab={["Grupo", "Dados"]} linhas={[
          ["Conta", "E-mail, senha (guardada cifrada pelo serviço de login; ninguém do Mesaí consegue ler), data e versão do aceite dos termos."],
          ["Assinatura", "Nome completo de quem paga, CPF ou CNPJ, celular com WhatsApp, plano, forma de pagamento (Pix ou cartão), cupom usado, situação dos pagamentos e notas fiscais. Se a casa cancelar: data, protocolo, valor devolvido e o motivo, se a pessoa quiser contar."],
          ["Cartão", "O número, a validade e o código do cartão são digitados direto na empresa de pagamento. O Mesaí recebe só um identificador e, às vezes, os 4 últimos dígitos e a bandeira."],
          ["Casa", "Nome, endereço, horário, cardápio, fotos, mesas, PIN da equipe, taxa de serviço e couvert."],
          ["Uso", "Ações feitas no painel (como aceitar ou cancelar pedidos), datas e horários, e registros técnicos de acesso: endereço IP, data, hora, navegador e aparelho."],
        ]} />
        <p><b>Do cliente da mesa</b></p>
        <p>Não pedimos nome, CPF, telefone, e-mail, localização nem cadastro. O que existe é:</p>
        <T cab={["Grupo", "Dados"]} linhas={[
          ["Pedido", "Itens, tamanhos, adicionais, quantidades, valores, horário, mesa e situação (recebido, preparando, entregue, cancelado e o motivo)."],
          ["Observações", "O que a pessoa escrever no pedido, como \"sem cebola\". Se ela escrever algo sobre saúde, como uma alergia, isso é um dado sensível: usamos apenas para o restaurante preparar o prato certo."],
          ["Mesa", "Quantas pessoas estão na mesa (usado para o couvert) e os chamados de garçom e de conta."],
          ["Técnicos", "Endereço IP, data, hora e navegador, registrados pela hospedagem para segurança e para cumprir a lei."],
        ]} />
        <p>Recomendamos não escrever nas observações nada que identifique a pessoa (nome completo, CPF, telefone). Não é necessário para pedir.</p>
        <p><b>Do visitante do site</b></p>
        <p>Registros técnicos de acesso e as escolhas guardadas no próprio aparelho, descritas na seção de cookies. Quem preenche o formulário de contato informa nome, WhatsApp, nome do restaurante e, se quiser, a cidade; guardamos também o site ou a campanha de onde a pessoa veio.</p>
        <p>Contamos quantas visitas, pedidos de teste, cadastros e escolhas no aviso de cookies acontecem por dia e de qual site vieram. São só totais, que não identificam ninguém. Com o aceite no aviso de cookies, usamos também o Microsoft Clarity. Não usamos pixels de anúncio.</p>
      </Sec>

      <Sec id="finalidades">
        <T cab={["Para quê", "Base legal (LGPD)"]} linhas={[
          ["Criar e manter a conta, entrar no painel, recuperar a senha.", "Execução de contrato (art. 7º, V)."],
          ["Cobrar a assinatura, aplicar cupons, emitir nota fiscal, avisar sobre vencimentos e atrasos.", "Execução de contrato (art. 7º, V) e obrigação legal (art. 7º, II)."],
          ["Validar CPF ou CNPJ e evitar fraude, inclusive uso indevido de cupons.", "Legítimo interesse (art. 7º, IX) e proteção ao crédito (art. 7º, X)."],
          ["Mostrar o cardápio, receber pedidos e chamados, calcular a conta da mesa e mostrar Finanças ao restaurante.", "Execução do contrato com o restaurante, como operador e conforme as instruções dele (arts. 7º, V, e 39)."],
          ["Usar observações sobre saúde, como alergias, para preparar o pedido.", "Fornecidas pela própria pessoa para essa finalidade, e para proteger a sua saúde (art. 11, I e II, \"e\")."],
          ["Guardar registros de acesso por 6 meses.", "Obrigação legal (Marco Civil da Internet, art. 15)."],
          ["Manter a plataforma segura, investigar abusos e corrigir falhas.", "Legítimo interesse (art. 7º, IX)."],
          ["Responder suporte e pedidos de titulares; defender direitos em processos.", "Execução de contrato, obrigação legal e exercício regular de direitos (art. 7º, VI)."],
          ["Responder a quem pediu contato pelo formulário do site e apresentar o Mesaí.", "Procedimentos antes do contrato, a pedido da própria pessoa (art. 7º, V)."],
          ["Entender como as páginas de divulgação são usadas, com o Microsoft Clarity.", "Consentimento (art. 7º, I), que pode ser retirado a qualquer momento."],
          ["Mandar novidades do Mesaí ao restaurante.", "Legítimo interesse, com opção de sair em toda mensagem."],
        ]} />
      </Sec>

      <Sec id="aparelho">
        <p>O necessário para o Mesaí funcionar fica sempre ligado. Os cookies de análise só entram com o seu aceite. Nada disso serve para mostrar propaganda.</p>
        <T cab={["O que fica guardado", "Para quê", "Quanto tempo"]} linhas={[
          ["Cookies de sessão do login (sb-…)", "Manter o restaurante conectado ao painel.", "Até sair ou a sessão expirar."],
          ["Itens no carrinho da mesa", "Não perder o pedido se a tela recarregar.", "Até enviar o pedido ou limpar o navegador."],
          ["Avisos já vistos da mesa", "Não repetir o mesmo aviso de pedido pronto ou cancelado.", "Até limpar o navegador."],
          ["Plano e cupom escolhidos", "Lembrar a escolha durante o cadastro.", "Até assinar ou limpar o navegador."],
          ["Origem da visita e passos já contados", "Somar a visita uma vez só e saber de qual site ela veio.", "Até fechar a aba."],
          ["Número do teste (mesai_teste)", "Separar o seu teste na casa de exemplo do teste dos outros visitantes.", "Até fechar o navegador. O teste parado some em cerca de um dia."],
          ["Escolha sobre cookies", "Não perguntar de novo.", "Até limpar o navegador."],
          ["Lista limpa da cozinha", "Esconder pedidos já entregues na tela da cozinha daquele aparelho.", "Até limpar o navegador."],
        ]} />
        <p>Como são essenciais, esses itens não dependem de consentimento. Dá para apagá-los nas configurações do navegador, mas o login e o carrinho deixam de funcionar.</p>
        <p><b>Análise, só com o seu aceite:</b> o Microsoft Clarity usa cookies próprios (como _clck e _clsk, que duram até 1 ano) para gravar cliques, rolagem e movimentos nas páginas de divulgação. O que é digitado nos formulários fica escondido. Ele não funciona no cardápio da mesa, no painel nem na conta. Para mudar a escolha, use o link “Cookies” no rodapé da página inicial.</p>
      </Sec>

      <Sec id="compartilhamento">
        <p><b>O Mesaí não vende, não aluga e não troca dados pessoais.</b> Compartilhamos só o necessário com:</p>
        <T cab={["Com quem", "Para quê"]} linhas={[
          ["O restaurante", "Ver os pedidos, chamados e a conta das suas mesas. Um restaurante nunca vê dados de outro."],
          ["Supabase", "Banco de dados, login e guarda das fotos."],
          ["Vercel", "Hospedagem do site e do painel."],
          ["Hostinger", "Registro do domínio e direcionamento do endereço."],
          ["Microsoft (Clarity)", "Análise de uso das páginas de divulgação, só de quem aceitou os cookies. A Microsoft trata esses dados conforme a declaração de privacidade dela."],
          ["Resend", "Envio dos e-mails de login, recuperação de senha e avisos."],
          ["Empresa de pagamento", "Cobrança por Pix ou cartão, emissão de boletos e recibos. Recebe nome, CPF ou CNPJ, e-mail, celular e valor."],
          ["Contabilidade e emissão de nota", "Emitir a nota fiscal da assinatura e cumprir obrigações fiscais."],
          ["Autoridades", "Quando houver ordem judicial ou obrigação legal, no limite do que for exigido."],
        ]} />
        <p>Esses fornecedores tratam os dados em nome do Mesaí, com contratos que exigem confidencialidade e segurança. Em caso de venda, fusão ou reorganização da empresa, os dados podem passar à nova responsável, que segue obrigada a esta política.</p>
      </Sec>

      <Sec id="internacional">
        <p>
          Alguns fornecedores (como Supabase, Vercel, Resend e Microsoft) podem guardar ou processar dados em servidores fora do Brasil,
          principalmente nos Estados Unidos. Essas transferências seguem o art. 33 da LGPD e as regras da ANPD sobre transferência
          internacional, com contratos que incluem cláusulas de proteção de dados e medidas de segurança equivalentes às exigidas aqui.
        </p>
      </Sec>

      <Sec id="prazos">
        <T cab={["Dado", "Por quanto tempo"]} linhas={[
          ["Conta, casa, cardápio e pedidos", "Enquanto a assinatura existir e até 90 dias depois do fim. Depois, apagados."],
          ["Dados de cobrança e notas fiscais", "Pelo prazo da lei tributária e civil, em geral 5 anos depois do pagamento."],
          ["Registros de acesso (IP, data e hora)", "6 meses, como pede o Marco Civil da Internet. Mais tempo só com ordem judicial."],
          ["Chamados de garçom e de conta", "Enquanto a assinatura existir, como histórico da casa."],
          ["Pedidos de titulares e suporte", "Até 5 anos, para provar que respondemos."],
          ["Contato deixado no formulário do site", "Até 12 meses, se não virar cliente, ou antes, se a pessoa pedir."],
          ["O que fica no aparelho", "Até a pessoa limpar o navegador ou terminar o pedido."],
        ]} />
        <p>O restaurante pode pedir, a qualquer momento, que pedidos antigos das suas mesas sejam apagados ou anonimizados.</p>
      </Sec>

      <Sec id="seguranca">
        <L itens={[
          "Toda a comunicação é criptografada (HTTPS).",
          "As senhas são guardadas com criptografia de mão única pelo serviço de login. Ninguém do Mesaí consegue ver uma senha.",
          "O banco de dados não aceita leitura ou escrita direta do navegador. Tudo passa pelo servidor, que confere quem está pedindo e a qual casa os dados pertencem.",
          "As chaves de acesso ao banco ficam só no servidor, nunca no aparelho.",
          "A equipe usa um PIN para o painel, separado da senha do dono.",
          "Só as pessoas do Mesaí que precisam acessam dados pessoais, e só para suporte ou segurança.",
          "Os dados de cartão ficam com a empresa de pagamento, que segue o padrão de segurança de cartões (PCI DSS).",
        ]} />
        <p>Nenhum sistema é totalmente imune a ataques, mas trabalhamos para manter os riscos baixos e revisamos as medidas sempre que a plataforma muda.</p>
      </Sec>

      <Sec id="incidentes">
        <p>
          Se acontecer um incidente de segurança que possa trazer risco ou dano relevante às pessoas, o Mesaí comunica a Autoridade
          Nacional de Proteção de Dados (ANPD) e as pessoas afetadas no prazo da regulamentação da ANPD (hoje, 3 dias úteis a partir de
          quando soubermos), dizendo o que aconteceu, quais dados foram afetados, os riscos e o que foi feito. Quando o incidente
          envolver dados de clientes da mesa, avisamos também o restaurante, que é o controlador desses dados.
        </p>
      </Sec>

      <Sec id="direitos">
        <p>Pela LGPD (art. 18), toda pessoa pode pedir:</p>
        <L itens={[
          "confirmação de que tratamos dados seus e acesso a eles;",
          "correção de dados incompletos, errados ou desatualizados;",
          "anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desacordo com a lei;",
          "portabilidade dos dados para outro fornecedor;",
          "eliminação dos dados tratados com consentimento, e informação sobre o que acontece se não consentir;",
          "informação sobre com quem compartilhamos;",
          "revogação do consentimento, quando ele for a base;",
          "oposição a um tratamento feito com outra base, se houver descumprimento da lei.",
        ]} />
        <p>
          Para pedir, escreva para <V valor={emailPriv} falta="e-mail de privacidade" /> a partir do e-mail da conta, ou com
          informações que nos ajudem a achar os dados (por exemplo, o restaurante, a mesa e o horário do pedido). Podemos pedir uma
          confirmação de identidade para não entregar dados à pessoa errada. Respondemos de forma simples em até 15 dias, e a resposta
          completa no prazo da lei.
        </p>
        <p>
          Alguns dados não podem ser apagados na hora porque a lei manda guardar (como notas fiscais e registros de acesso). Nesses
          casos, explicamos o motivo e apagamos assim que o prazo acabar. Se achar que não foi bem atendido, você também pode reclamar à
          ANPD, em <a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">gov.br/anpd</a>.
        </p>
      </Sec>

      <Sec id="menores">
        <p>
          A conta do Mesaí é para empresas e para maiores de 18 anos. Na mesa, crianças e adolescentes podem usar o cardápio junto com os
          seus responsáveis. Como não pedimos identificação de quem pede, não sabemos a idade de quem usa a mesa, e não fazemos nenhum
          uso desses dados além de atender o pedido. A venda de bebida alcoólica a menores é proibida e cabe ao restaurante conferir.
        </p>
      </Sec>

      <Sec id="automatizadas">
        <p>
          O Mesaí não toma decisões automáticas que afetem direitos das pessoas, não monta perfis de consumo dos clientes da mesa e não
          mostra publicidade. Os números de Finanças (mais pedidos, horário de pico) são estatísticas da casa, sem identificar ninguém.
        </p>
      </Sec>

      <Sec id="mudancas">
        <p>
          Esta política pode mudar quando a plataforma ou a lei mudarem. A data e a versão ficam no topo da página. Mudanças relevantes
          são avisadas aos restaurantes por e-mail e no painel, com antecedência. Os <Link href="/termos" className="font-semibold underline underline-offset-4">Termos de uso</Link> explicam
          o que acontece se o restaurante não concordar.
        </p>
      </Sec>

      <Sec id="contato">
        <L itens={[
          <>Privacidade e pedidos de titulares: <V valor={emailPriv} falta="e-mail de privacidade" />.</>,
          <>Encarregado (DPO): <V valor={EMPRESA.encarregado} falta="nome do encarregado" />.</>,
          <>Assuntos gerais e suporte: <V valor={EMPRESA.email} falta="e-mail de contato" />{EMPRESA.whatsapp && <> ou WhatsApp {EMPRESA.whatsapp}</>}.</>,
        ]} />
      </Sec>
    </PaginaLegal>
  );
}
