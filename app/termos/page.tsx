import Link from "next/link";
import { L, PaginaLegal, S, V } from "@/components/legal/PaginaLegal";
import { DIAS_ARREPENDIMENTO, DIAS_UTEIS_DEVOLUCAO } from "@/lib/cancelamento";
import { EMPRESA } from "@/lib/legal";
import { PLANOS, reais, MAX_MESAS_EXTRAS, MESA_EXTRA_CENTS, MESES_PAGOS_NO_ANO } from "@/lib/planos";

export const metadata = { title: "Termos de uso · Mesaí", description: "As regras da assinatura do Mesaí: planos, cobrança, cancelamento e responsabilidades." };

const SECOES: [string, string][] = [
  ["quem-somos", "Quem somos e o que estes termos cobrem"],
  ["definicoes", "Palavras usadas aqui"],
  ["aceite", "Aceite e quem pode contratar"],
  ["conta", "Cadastro e segurança da conta"],
  ["servico", "O que o Mesaí faz e o que não faz"],
  ["planos", "Planos, preços e cobrança"],
  ["cupons", "Cupons e condições promocionais"],
  ["atraso", "Atraso no pagamento e suspensão"],
  ["cancelamento", "Arrependimento, cancelamento e reembolso"],
  ["restaurante", "Responsabilidades do restaurante"],
  ["proibido", "Usos proibidos"],
  ["conteudo", "Cardápio, fotos e demais conteúdos do restaurante"],
  ["propriedade", "Propriedade intelectual do Mesaí"],
  ["dados", "Dados pessoais"],
  ["disponibilidade", "Funcionamento, manutenção e suporte"],
  ["responsabilidade", "Limites de responsabilidade"],
  ["indenizacao", "Indenização"],
  ["encerramento", "Duração e encerramento pelo Mesaí"],
  ["depois", "Depois que a assinatura termina"],
  ["mudancas", "Mudanças nestes termos"],
  ["comunicacao", "Como a gente se comunica"],
  ["gerais", "Disposições gerais"],
  ["foro", "Lei aplicável e foro"],
];

const n = (id: string) => SECOES.findIndex(([s]) => s === id) + 1;
const Sec = ({ id, children }: { id: string; children: React.ReactNode }) => <S id={id} n={n(id)} titulo={SECOES[n(id) - 1][1]}>{children}</S>;

export default function Termos() {
  const mesa = PLANOS.mesa, salao = PLANOS.salao;
  return (
    <PaginaLegal
      titulo="Termos de uso"
      outro={{ href: "/privacidade", nome: "Política de privacidade" }}
      secoes={SECOES}
      resumo={[
        `Mesa custa ${reais(mesa.mensalCents)} por mês (até ${mesa.limiteMesas} mesas) e Salão ${reais(salao.mensalCents)} por mês. Sem taxa por pedido.`,
        "Dias grátis só com cupom. Sem cupom, o painel e os pedidos abrem depois do primeiro pagamento.",
        "Nos primeiros 7 dias da primeira assinatura você pode desistir e recebe tudo de volta.",
        "Depois disso, cancela pelo painel quando quiser, sem multa. No mensal, vale até o fim do período já pago; no anual, devolvemos o que sobrar.",
        "O cardápio, os preços, as taxas e o atendimento ao cliente da mesa são do restaurante.",
        "O Mesaí não recebe o pagamento da conta da mesa: isso fica entre o cliente e o restaurante.",
        "Se a mensalidade atrasar 15 dias, o painel e os pedidos das mesas ficam pausados até o pagamento.",
      ]}
    >
      <Sec id="quem-somos">
        <p>
          O Mesaí é uma plataforma de cardápio digital e pedidos na mesa, oferecida por assinatura a restaurantes, bares, cafés e
          estabelecimentos parecidos. Quem oferece o serviço é <V valor={EMPRESA.razaoSocial} falta="razão social" />, inscrito no
          {EMPRESA.tipoDocumento} sob o nº <V valor={EMPRESA.documento} falta={EMPRESA.tipoDocumento} />, com endereço em <V valor={EMPRESA.endereco} falta="endereço" />{" "}
          (chamada aqui de &quot;Mesaí&quot; ou &quot;a gente&quot;).
        </p>
        <p>
          Estes Termos de uso são o contrato entre o Mesaí e o restaurante que assina o serviço. Eles valem para o site, o painel, as
          telas de mesa (tablet ou celular pelo QR) e qualquer outra parte da plataforma. A <Link href="/privacidade" className="font-semibold underline underline-offset-4">Política de privacidade</Link>{" "}
          faz parte destes termos e explica como os dados pessoais são tratados.
        </p>
      </Sec>

      <Sec id="definicoes">
        <L itens={[
          <><b>Plataforma:</b> o site do Mesaí, o painel da casa, as telas de mesa e os sistemas por trás deles.</>,
          <><b>Restaurante ou assinante:</b> a empresa ou pessoa que contrata um plano para o seu estabelecimento.</>,
          <><b>Responsável pela conta:</b> a pessoa que cria a conta, aceita estes termos e age em nome do restaurante.</>,
          <><b>Equipe:</b> garçons, cozinha, caixa e outras pessoas que o restaurante deixa usar o painel, inclusive pelo PIN.</>,
          <><b>Cliente da mesa:</b> quem está no restaurante e usa o cardápio da mesa para ver, pedir, chamar o garçom ou ver a conta.</>,
          <><b>Conteúdo do restaurante:</b> nome, endereço, horários, cardápio, descrições, preços, fotos, taxas e qualquer coisa que o restaurante cadastrar.</>,
          <><b>Casa:</b> cada estabelecimento cadastrado. Uma conta pode ter até 5 casas, e cada casa tem a sua própria assinatura.</>,
          <><b>Período:</b> o ciclo pago da assinatura, de um mês (plano mensal) ou de doze meses (plano anual).</>,
        ]} />
      </Sec>

      <Sec id="aceite">
        <p>
          Ao marcar a caixa de aceite e criar a conta, ou ao assinar um plano, o responsável declara que leu e concorda com estes termos
          e com a Política de privacidade. Guardamos a data e a versão do texto aceito.
        </p>
        <p>Para contratar, o responsável precisa:</p>
        <L itens={[
          "ter 18 anos ou mais e plena capacidade civil;",
          "ter poderes para representar o restaurante, quando ele for uma empresa;",
          "usar o Mesaí para a atividade do próprio estabelecimento, e não como consumidor final.",
        ]} />
        <p>Se não concordar com algum ponto, não crie a conta e não use a plataforma.</p>
      </Sec>

      <Sec id="conta">
        <L itens={[
          "Os dados do cadastro e da cobrança (nome completo, CPF ou CNPJ, celular, e-mail) precisam ser verdadeiros e ficar atualizados.",
          "A senha e o PIN da equipe são pessoais da casa. Não compartilhe fora da equipe e troque sempre que alguém sair.",
          "Tudo o que for feito com a conta ou com o PIN é considerado feito pelo restaurante, até que ele avise o Mesaí de um acesso indevido.",
          "Se perceber uso que não reconhece, troque a senha e o PIN na hora e escreva para a gente.",
          "O Mesaí pode pedir documentos para confirmar a identidade ou os dados de cobrança, e pode recusar ou encerrar cadastros com dados falsos.",
        ]} />
      </Sec>

      <Sec id="servico">
        <p>Durante a assinatura, o restaurante pode:</p>
        <L itens={[
          "montar o cardápio com categorias, fotos, tamanhos, sabores, adicionais e limites de escolha;",
          "gerar um QR para cada mesa e usar o cardápio em tablet ou no celular do cliente;",
          "receber pedidos, chamados de garçom e pedidos de conta no painel, com aviso sonoro;",
          "mostrar ao cliente a conta da mesa, com os itens pedidos, cancelamentos, taxa de serviço e couvert artístico, quando a casa usar;",
          "trocar o cliente de mesa, fechar a conta e liberar a mesa para o próximo;",
          "acompanhar vendas, pratos mais pedidos e horários de pico na aba Finanças, e baixar a planilha dos pedidos.",
        ]} />
        <p>O Mesaí <b>não</b> é, e não substitui:</p>
        <L itens={[
          "meio de pagamento da conta da mesa: o cliente paga direto ao restaurante, do jeito que o restaurante aceitar;",
          "emissor de cupom ou nota fiscal das vendas do restaurante, nem ponto de venda fiscal;",
          "aplicativo de entrega, marketplace ou intermediário da venda;",
          "sistema de estoque, contabilidade ou folha de pagamento.",
        ]} />
        <p>
          Os valores mostrados na conta da mesa e em Finanças são calculados a partir do que foi cadastrado e pedido. Eles servem de
          apoio e não substituem o controle fiscal e contábil do restaurante.
        </p>
        <p>
          O Mesaí pode melhorar, mudar ou retirar funções para manter a plataforma segura e atualizada. Se uma mudança tirar algo
          essencial do plano contratado, a gente avisa com 30 dias de antecedência e o restaurante pode cancelar sem multa.
        </p>
      </Sec>

      <Sec id="planos">
        <p>Os planos em vigor são:</p>
        <L itens={[
          <><b>Mesa:</b> {reais(mesa.mensalCents)} por mês, para casas com até {mesa.limiteMesas} mesas.</>,
          <><b>Salão:</b> {reais(salao.mensalCents)} por mês, sem o limite de mesas do plano Mesa (até {salao.limiteMesas} por casa).</>,
          <><b>Anual:</b> qualquer plano pode ser pago por doze meses de uma vez, pelo valor de dez mensalidades.</>,
        ]} />
        <L itens={[
          "Não existe taxa por pedido, por mesa a mais dentro do limite do plano, nem porcentagem sobre as vendas.",
          "Os preços estão em reais e já incluem os tributos do serviço. O Mesaí emite a nota fiscal da assinatura.",
          "A cobrança é feita por uma empresa de pagamento parceira, por Pix ou cartão de crédito, conforme a escolha feita no cadastro.",
          "Nada é cobrado sozinho, nem no cartão: a cada período, o responsável paga a mensalidade pelo painel, com Pix ou cartão. O painel avisa antes do vencimento.",
          "O Mesaí não recebe nem guarda o número do cartão: ele fica com a empresa de pagamento.",
          "Não existe teste grátis sem cupom: o painel e os pedidos das mesas abrem depois do primeiro pagamento. Com cupom de dias grátis, eles abrem na hora; quando os dias acabam nada é cobrado sozinho e, sem pagamento, o painel e os pedidos ficam pausados e os dados continuam guardados. Casas criadas antes desta versão dos termos mantêm o teste de 14 dias prometido no cadastro.",
          "A primeira cobrança acontece no primeiro pagamento, e o período pago começa nesse dia ou, se ainda houver dias grátis, quando eles terminarem. As seguintes, na mesma data dos meses seguintes (ou dos anos seguintes, no anual).",
          "Mudar de plano: a subida para o Salão vale na hora, com cobrança da diferença proporcional; a descida para o Mesa vale a partir do período seguinte, desde que a casa esteja dentro do limite de mesas. Durante os dias grátis, a troca vale na hora e não cobra diferença.",
          "Passar do mensal para o anual: o anual começa quando o pagamento confirma, e os dias do mensal já pagos e ainda não usados são descontados do valor, na proporção do que foi pago. Dias grátis que ainda faltarem são somados ao fim do período. Se a assinatura anual for cancelada depois, esse desconto conta como valor pago.",
          `Mesas extras: no plano Mesa, a casa pode contratar até ${MAX_MESAS_EXTRAS} mesas além das ${mesa.limiteMesas}, por ${reais(MESA_EXTRA_CENTS)} por mês cada (${reais(MESA_EXTRA_CENTS * MESES_PAGOS_NO_ANO)} por ano, no anual). A primeira cobrança é proporcional aos dias que faltam no período pago, e as mesas abrem quando o pagamento confirma. Ao retirar uma mesa extra, ela deixa de ser cobrada na mensalidade seguinte.`,
          "Os preços podem ser reajustados no máximo uma vez a cada 12 meses, com aviso de 30 dias. O novo valor vale a partir do período seguinte ao aviso, e quem não concordar pode cancelar sem multa. Um período já pago nunca muda de preço.",
        ]} />
      </Sec>

      <Sec id="cupons">
        <p>O Mesaí pode oferecer cupons de dias grátis ou de desconto. As condições de cada cupom aparecem na tela antes da assinatura e valem assim:</p>
        <L itens={[
          "o cupom de dias grátis vale pelo número de dias informado, contado da criação da casa, em qualquer plano; no fim, nada é cobrado sozinho;",
          "o cupom de desconto vale apenas pelo número de meses informado; depois disso, a mensalidade volta ao preço normal automaticamente, sem novo aviso. Ele vale só no plano mensal, não se soma a outros descontos e acaba se a casa trocar para o anual;",
          "o cupom vale uma vez por casa e não é reaplicado se a assinatura for cancelada e feita de novo;",
          "cupom não tem valor em dinheiro, não é trocado nem devolvido;",
          "o Mesaí pode encerrar uma campanha a qualquer momento para novas assinaturas, mas mantém o benefício de quem já aplicou o cupom até o fim do prazo prometido;",
          "uso de cupom com fraude, como várias contas para a mesma casa, cancela o benefício e permite cobrar a diferença.",
        ]} />
      </Sec>

      <Sec id="atraso">
        <p>Se a mensalidade não for paga no vencimento:</p>
        <L itens={[
          "no dia seguinte, a gente avisa por e-mail e no painel;",
          "a partir do 7º dia de atraso, o aviso fica fixo no painel;",
          "a partir do 15º dia de atraso, o painel e os pedidos das mesas ficam pausados (o cardápio continua visível). Nada é apagado: cardápio, mesas e histórico continuam guardados;",
          "pagando, tudo volta a funcionar em até 1 dia útil, normalmente na hora;",
          "depois de 60 dias de atraso, a assinatura é encerrada e vale o que diz a seção \"Depois que a assinatura termina\".",
        ]} />
        <p>
          Sobre o valor em atraso podem incidir multa de 2% e juros de 1% ao mês, proporcionais aos dias de atraso. Cobranças feitas por
          engano do Mesaí são devolvidas integralmente.
        </p>
      </Sec>

      <Sec id="cancelamento">
        <p><b>Como cancelar.</b> Pelo painel, em <b>Assinatura → Cancelar assinatura</b>, a qualquer dia e hora, sem multa, sem fidelidade e sem precisar falar com ninguém. O pedido vale na hora em que é confirmado, e a tela mostra um comprovante com data e número de protocolo. Quem preferir, ou não conseguir entrar no painel, pode pedir pelo e-mail <V valor={EMPRESA.email} falta="e-mail de contato" />: vale a data em que o e-mail foi enviado.</p>
        <p><b>Direito de desistir em {DIAS_ARREPENDIMENTO} dias.</b> Na primeira assinatura de cada casa, o restaurante pode desistir em até {DIAS_ARREPENDIMENTO} dias corridos depois do primeiro pagamento, sem dizer o motivo, e recebe de volta tudo o que pagou nesse período. A gente dá esse prazo a toda casa, seja empresa ou pessoa física. O painel e os pedidos param quando a desistência é confirmada.</p>
        <p><b>Plano mensal.</b> A casa continua funcionando até o fim do período já pago, e não há nova cobrança. Não há devolução proporcional de dias de um mês já começado.</p>
        <p>
          <b>Plano anual.</b> Passados os {DIAS_ARREPENDIMENTO} dias, devolvemos o valor pago menos os meses já usados, contando o mês em curso, cada um pelo
          preço mensal normal (sem o desconto do anual). A casa funciona até o fim do mês em curso. Exemplo: no plano Mesa anual, de{" "}
          {reais(mesa.mensalCents * MESES_PAGOS_NO_ANO)}, quem cancela no terceiro mês usou {reais(mesa.mensalCents * 3)} e recebe {reais(mesa.mensalCents * (MESES_PAGOS_NO_ANO - 3))}. A partir do
          décimo mês não sobra valor a devolver, e a casa funciona até o fim do ano pago.
        </p>
        <p><b>Dias grátis.</b> Quem cancela durante o teste usa até o último dia grátis e não paga nada.</p>
        <p><b>Mensalidade atrasada.</b> Quem cancela com a mensalidade vencida não precisa pagar os dias de atraso. O painel e os pedidos param na hora.</p>
        <p><b>Devolução.</b> É feita em até {DIAS_UTEIS_DEVOLUCAO} dias úteis depois do pedido, no mesmo meio de pagamento. Se a empresa de pagamento não permitir mais o estorno, ou não permitir devolver só uma parte, a devolução é feita por Pix ao titular da assinatura. No cartão, o prazo para aparecer na fatura depende do banco emissor.</p>
        <p><b>Voltar atrás.</b> Quando não há valor a devolver, o cancelamento pode ser desfeito pelo painel até o último dia de acesso. Depois disso, ou quando houver devolução, basta assinar de novo. O direito de desistir em {DIAS_ARREPENDIMENTO} dias vale só na primeira assinatura.</p>
      </Sec>

      <Sec id="restaurante">
        <p>O restaurante é o único responsável pelo próprio estabelecimento e pela relação com os seus clientes. Em especial, ele deve:</p>
        <L itens={[
          "manter o cardápio correto e atualizado: nomes, descrições, ingredientes que causam alergia, tamanhos, preços e disponibilidade;",
          "informar os preços de forma clara, em reais, como pedem o Código de Defesa do Consumidor e as regras de informação de preços;",
          "deixar claro ao cliente que a taxa de serviço é opcional, e informar o couvert artístico antes do consumo, com o valor por pessoa. O Mesaí mostra essas linhas na conta, mas quem decide se cobra, quanto e como avisa é o restaurante;",
          "preparar, entregar e cobrar os pedidos, resolver erros, cancelamentos, trocas e reclamações dos clientes da mesa;",
          "emitir os documentos fiscais das próprias vendas e cumprir as obrigações tributárias, sanitárias, trabalhistas e de consumo;",
          "não vender bebida alcoólica a menores de 18 anos, inclusive quando o pedido vier pela mesa;",
          "providenciar e cuidar dos tablets, da internet, da impressão e da fixação das plaquinhas com QR;",
          "ter um jeito alternativo de anotar pedidos (comanda de papel, por exemplo) para quedas de internet ou de energia;",
          "avisar os clientes da mesa, por exemplo numa plaquinha ou no próprio cardápio, que os pedidos passam pelo Mesaí, e indicar onde fica a política de privacidade da casa;",
          "orientar a equipe sobre o uso correto do painel e do PIN.",
        ]} />
      </Sec>

      <Sec id="proibido">
        <p>Não é permitido usar o Mesaí para:</p>
        <L itens={[
          "vender produtos ou serviços proibidos por lei ou sem as licenças exigidas;",
          "publicar conteúdo falso, ofensivo, discriminatório ou que viole direitos de outras pessoas, incluindo fotos sem autorização;",
          "usar uma mesma assinatura para mais de uma casa, ou burlar o limite de mesas do plano;",
          "revender, alugar ou sublicenciar a plataforma sem um acordo por escrito com o Mesaí;",
          "copiar, desmontar ou tentar descobrir o código da plataforma, salvo o que a lei permitir;",
          "acessar dados de outras casas, testar falhas de segurança sem autorização, sobrecarregar os servidores ou coletar dados de forma automatizada;",
          "enviar vírus, programas maliciosos ou qualquer coisa que prejudique a plataforma ou outras pessoas.",
        ]} />
        <p>Quem achar uma falha de segurança pode avisar pelo e-mail de contato. A gente agradece e corrige o quanto antes.</p>
      </Sec>

      <Sec id="conteudo">
        <L itens={[
          "O conteúdo do restaurante continua sendo do restaurante.",
          "Para o serviço funcionar, o restaurante autoriza o Mesaí, sem custo e enquanto durar a assinatura, a guardar, copiar, redimensionar e exibir esse conteúdo nas telas da plataforma.",
          "O restaurante garante que tem o direito de usar as fotos, marcas e textos que cadastra, e responde por eles.",
          "O Mesaí pode retirar do ar, com aviso, conteúdo que seja ilegal, que viole direitos de terceiros ou que receba ordem judicial.",
          "O nome ou a marca do restaurante só aparecem em divulgação do Mesaí (por exemplo, como cliente na página inicial) com autorização do restaurante.",
          "As fotos de exemplo do site são de licença aberta e têm os autores listados na página de créditos.",
        ]} />
      </Sec>

      <Sec id="propriedade">
        <p>
          A marca Mesaí, o logotipo, o visual, os textos do site e o software da plataforma são do Mesaí ou de quem licenciou a ele. A
          assinatura dá ao restaurante o direito de usar a plataforma durante o período pago, para o próprio estabelecimento, sem
          transferir nenhum direito de propriedade. Sugestões enviadas pelo restaurante podem ser usadas para melhorar o Mesaí, sem
          obrigação de pagamento.
        </p>
      </Sec>

      <Sec id="dados">
        <p>
          O tratamento de dados pessoais segue a Lei Geral de Proteção de Dados (Lei 13.709/2018) e está explicado na{" "}
          <Link href="/privacidade" className="font-semibold underline underline-offset-4">Política de privacidade</Link>. Em resumo:
        </p>
        <L itens={[
          "Para os dados da conta e da cobrança do restaurante, o Mesaí é o controlador.",
          "Para os dados dos clientes da mesa (pedidos, observações, número de pessoas, chamados), o controlador é o restaurante, e o Mesaí atua como operador, tratando esses dados apenas para prestar o serviço e conforme as instruções do restaurante.",
          "Como operador, o Mesaí se compromete a: usar esses dados só para o serviço; manter sigilo; adotar medidas de segurança; contratar apenas fornecedores que ofereçam proteção adequada; avisar o restaurante sem demora sobre incidentes de segurança que o afetem; ajudar o restaurante a responder pedidos dos titulares; e apagar os dados ao fim do contrato, salvo guarda exigida por lei.",
          "O restaurante, como controlador, decide para que usa esses dados e responde por informar seus clientes.",
        ]} />
      </Sec>

      <Sec id="disponibilidade">
        <L itens={[
          "A gente trabalha para que o Mesaí funcione 24 horas por dia, todos os dias, mas não é possível garantir que ele nunca vá parar.",
          "Manutenções programadas são feitas, sempre que possível, de madrugada, com aviso prévio quando puderem afetar o uso.",
          "O funcionamento também depende de coisas fora do nosso controle: a internet e os aparelhos do restaurante, provedores de hospedagem, de banco de dados e de pagamento, e falhas de energia.",
          <>O suporte é feito pelo e-mail <V valor={EMPRESA.email} falta="e-mail de contato" /> e pelo WhatsApp{EMPRESA.whatsapp ? ` ${EMPRESA.whatsapp}` : ""}, em dias úteis, em horário comercial. Problemas que impedem a casa de receber pedidos têm prioridade.</>,
          "Se o Mesaí ficar fora do ar por culpa nossa por mais de 24 horas seguidas, o restaurante pode pedir desconto proporcional ao tempo parado na mensalidade seguinte.",
        ]} />
      </Sec>

      <Sec id="responsabilidade">
        <p>Dentro do que a lei permite:</p>
        <L itens={[
          "o Mesaí não responde por lucros que o restaurante deixou de ganhar, perda de clientes ou outros danos indiretos;",
          "o Mesaí não responde pelo conteúdo do cardápio, pelos produtos vendidos, pelo atendimento, pelas cobranças feitas ao cliente da mesa nem por qualquer relação de consumo entre o restaurante e seus clientes;",
          "o Mesaí não responde por pedidos perdidos ou atrasados por falha da internet, dos aparelhos ou da equipe do restaurante, nem por uso indevido da senha ou do PIN;",
          "a responsabilidade total do Mesaí, por qualquer motivo, fica limitada ao valor pago pela casa nos 12 meses anteriores ao fato.",
        ]} />
        <p>Esses limites não valem para danos causados com intenção ou culpa grave do Mesaí, nem para situações em que a lei não permita limitar a responsabilidade.</p>
      </Sec>

      <Sec id="indenizacao">
        <p>
          Se o Mesaí for cobrado, processado ou multado por algo que é responsabilidade do restaurante (o conteúdo do cardápio, um
          produto vendido, uma cobrança feita ao cliente, uma foto usada sem autorização, ou o descumprimento destes termos), o
          restaurante deve assumir a defesa ou reembolsar o Mesaí pelos valores que ele tiver que pagar, incluindo custos razoáveis com
          advogados. O Mesaí avisa o restaurante assim que souber, para que ele possa se defender.
        </p>
      </Sec>

      <Sec id="encerramento">
        <L itens={[
          "A assinatura vale por tempo indeterminado e continua a cada período pago, até ser cancelada.",
          "O Mesaí pode suspender ou encerrar a conta, com aviso, se o restaurante violar estes termos e não corrigir em 5 dias. Em casos graves (fraude, conteúdo ilegal, risco à segurança de outras pessoas ou ordem judicial), a suspensão pode ser imediata.",
          "O Mesaí pode também deixar de oferecer o serviço, avisando com pelo menos 30 dias de antecedência e devolvendo o valor proporcional do período pago e não usado.",
        ]} />
      </Sec>

      <Sec id="depois">
        <L itens={[
          "Até 30 dias depois do fim da assinatura, o restaurante pode pedir uma cópia dos seus dados, como a planilha de pedidos.",
          "Depois de 90 dias do fim, a casa, o cardápio, as fotos, as mesas e o histórico de pedidos são apagados.",
          "Ficam guardados só os dados que a lei manda manter: registros de cobrança e fiscais (pelo prazo da lei tributária, em geral 5 anos) e registros de acesso (6 meses, pelo Marco Civil da Internet).",
          "As plaquinhas com QR deixam de abrir o cardápio quando a casa é encerrada.",
        ]} />
      </Sec>

      <Sec id="mudancas">
        <p>
          Estes termos podem mudar. Quando a mudança for relevante, a gente avisa por e-mail e no painel com pelo menos 30 dias de
          antecedência, mostrando o que mudou. Mudanças exigidas por lei ou por autoridade podem valer antes. Se o restaurante não
          concordar, pode cancelar sem multa antes da data em que a mudança começa a valer. Continuar usando depois dessa data significa
          concordar com a nova versão. As versões anteriores ficam disponíveis a pedido.
        </p>
      </Sec>

      <Sec id="comunicacao">
        <p>
          Os avisos do Mesaí vão para o e-mail da conta e para o painel. O restaurante fala com a gente pelo e-mail{" "}
          <V valor={EMPRESA.email} falta="e-mail de contato" />{EMPRESA.whatsapp && <> ou pelo WhatsApp {EMPRESA.whatsapp}</>}. Avisos sobre cobrança podem ir também por WhatsApp, para o celular
          informado no cadastro.
        </p>
      </Sec>

      <Sec id="gerais">
        <L itens={[
          "Se alguma parte destes termos for considerada inválida, o restante continua valendo.",
          "Se o Mesaí deixar de exigir algum direito em algum momento, isso não significa que abriu mão dele.",
          "Estes termos não criam sociedade, vínculo de emprego, representação ou franquia entre o Mesaí e o restaurante.",
          "O restaurante não pode transferir a assinatura a outra pessoa sem concordância do Mesaí. O Mesaí pode transferir o contrato em caso de venda, fusão ou reorganização da empresa, mantendo as mesmas condições.",
          "Estes termos, a Política de privacidade e as condições mostradas na tela no momento da assinatura (plano, preço e cupom) formam o acordo completo entre as partes.",
        ]} />
      </Sec>

      <Sec id="foro">
        <p>
          Estes termos seguem as leis do Brasil. Antes de ir à Justiça, as partes tentam resolver qualquer problema conversando, pelo
          e-mail de contato. Fica eleito o foro da comarca de <V valor={EMPRESA.foro} falta="cidade/UF do foro" />, salvo quando a lei
          garantir ao restaurante o direito de propor a ação no próprio domicílio.
        </p>
      </Sec>
    </PaginaLegal>
  );
}
