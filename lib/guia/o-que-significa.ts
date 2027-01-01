/**
 * O QUE CADA TAREFA DA TRILHA SIGNIFICA, em uma ou duas frases para quem não é da área. Aparece no topo da
 * ficha (Guia, Cronograma e Tarefas). A chave é o id estável da ação; o teste barra ação sem explicação.
 */
import { ACOES_BASE, type AcaoDaTrilha } from "./trilha";

const TEXTOS: Readonly<Record<string, string>> = {
  // Fase 1 · Onboarding
  "F1.ON.01":
    "Conferir se o resumo da empresa (o que vende, para quem, preço, meta) está certo. Tudo o que vem depois usa essas informações.",
  "F1.ON.02":
    "Decidir como cada estudo será feito: escrito à mão, com um prompt pronto fora do app ou com a IA daqui.",
  "F1.ON.03":
    "Desenhar o caminho que o cliente faz hoje, do primeiro contato até a compra, para ver onde as vendas se perdem.",
  "F1.ON.04":
    "Registrar como a empresa é vista hoje e o que a diferencia das outras, antes de mudar qualquer mensagem.",
  "F1.ON.05":
    "Reunir logo, cores, letras e jeito de falar, para que páginas e anúncios tenham a mesma cara.",
  "F1.ON.06":
    "Garantir que a agência consegue entrar nas contas e tem as fotos, vídeos e textos da empresa. Sem isso o trabalho para.",
  "F1.ON.07": "Descobrir o que mais segura as vendas hoje e escolher o que resolver primeiro.",
  "F1.ON.08":
    "Organizar as tarefas no tempo e enviar o link ao cliente, para ele saber o que acontece em cada semana.",
  // Fase 1 · Produto
  "F1.PO.01":
    "Escrever onde a empresa quer chegar, com que recursos e em quanto tempo. É a base das metas e das decisões.",
  "F1.PO.02":
    "Entender o tamanho do mercado, a procura e o que as pessoas já compram, para não decidir no palpite.",
  "F1.PO.03":
    "Descrever quem é o cliente ideal: o que quer, o que teme e por que compra. É com essa pessoa que os anúncios falam.",
  "F1.PO.04":
    "Ver o que os concorrentes oferecem, cobram e prometem, para achar o espaço em que a empresa se destaca.",
  "F1.PO.05":
    "Juntar depoimentos, resultados, números e certificados que provam que a empresa entrega o que promete.",
  "F1.PO.06":
    "Montar uma oferta tão clara e vantajosa que seja difícil recusar: o que a pessoa recebe, garantia, bônus e preço.",
  "F1.PO.07":
    "Organizar os produtos em sequência, do mais fácil de comprar ao mais completo, para o mesmo cliente comprar mais vezes.",
  "F1.PO.08":
    "Criar algo de valor e gratuito (ou bem barato) que faça a pessoa certa deixar o contato.",
  "F1.PO.09":
    "Apresentar a oferta em conversas reais e ouvir a reação, para corrigir antes de gastar com anúncio.",
  // Fase 1 · Marketing
  "F1.MK.01":
    "Criar no CRM as etapas da venda, do contato novo ao fechamento, para todo lead ter um próximo passo.",
  "F1.MK.02":
    "Definir, para cada forma de atrair clientes que estiver ligada, o público, a mensagem, o canal e a meta.",
  "F1.MK.03":
    "Arrumar os lugares onde a pessoa pesquisa a empresa antes de chamar: site, perfil nas redes e Google.",
  "F1.MK.04":
    "Ligar anúncios, WhatsApp e formulários ao app, para os contatos chegarem aqui e os resultados serem medidos.",
  "F1.MK.05": "Marcar os links de cada canal para saber de onde veio cada contato e cada venda.",
  "F1.MK.06":
    "Escolher por onde o contato chega (WhatsApp, formulário, página) e as perguntas que mostram se ele tem verba, poder de decisão, necessidade e pressa.",
  "F1.MK.07":
    "Preparar os primeiros anúncios com aberturas diferentes, para descobrir qual chama mais atenção.",
  "F1.MK.08":
    "Montar o painel com os números principais e um link para o cliente acompanhar quando quiser.",
  // Fase 1 · Vendas
  "F1.VE.01":
    "Combinar o passo a passo do atendimento e quando voltar a falar com quem não respondeu, para nenhum contato ser esquecido.",
  "F1.VE.02":
    "Definir os números que mostram se as vendas vão bem, como contatos, reuniões, propostas e fechamentos.",
  "F1.VE.03":
    "Escrever o roteiro da conversa de venda: entender o problema, mostrar a solução, responder às dúvidas e fechar.",
  "F1.VE.04":
    "Colocar no CRM os contatos e clientes que a empresa já tem, para não começar do zero.",
  "F1.VE.05": "Ensinar a equipe a usar o CRM e o roteiro de vendas, com treino prático.",
  "F1.VE.06":
    "Definir quem atende cada contato e em quanto tempo. Quem responde primeiro costuma vender mais.",
  // Fase 1 · Financeiro
  "F1.FI.01":
    "Transformar a meta de faturamento em contas simples: quantos clientes, quantos contatos e quanto investir.",
  "F1.FI.02":
    "Calcular quanto sobra de cada venda e quanto a empresa precisa vender só para pagar as contas.",
  "F1.FI.03":
    "Definir o máximo que se pode gastar para conquistar um cliente (CAC), comparando com o que ele deixa na empresa ao longo do tempo (LTV).",
  "F1.FI.04":
    "Definir quanto investir por mês em marketing e como dividir entre as formas de atrair clientes.",
  "F1.FI.05":
    "Registrar metas específicas, com número e prazo, para todos saberem onde chegar e acompanharem.",
  "F1.FI.06":
    "Registrar o que entra e o que sai da empresa, para decidir com números e não pela sensação do mês.",
  // Fase 2 · Produto
  "F2.PO.01":
    "Colocar duas versões da oferta ou da isca para rodar ao mesmo tempo e ficar com a que traz mais resultado.",
  // Fase 2 · Motores
  "F2.MO.01":
    "Motor é uma forma de atrair clientes, como anúncios, conteúdo, prospecção ou indicação. Cada um precisa de dono, meta e verba.",
  "F2.MO.02":
    "Testar promessas e materiais diferentes para ver qual traz mais contatos bons pelo menor custo.",
  "F2.MO.03":
    "Colocar perguntas ou passos a mais antes do contato, para que só chegue à equipe quem tem interesse de verdade.",
  "F2.MO.10":
    "Criar a página ou o formulário que recebe quem clicou no anúncio e transforma a visita em contato.",
  "F2.MO.11": "Orientar quem vai gravar: o que falar, como enquadrar e quantas versões fazer.",
  "F2.MO.12": "Criar as imagens dos anúncios, com mensagem clara e a cara da marca.",
  "F2.MO.13": "Cortar, legendar e montar os vídeos gravados para virarem anúncios.",
  "F2.MO.14":
    "Escrever os textos que convencem: a fala dos vídeos, as legendas dos anúncios e o conteúdo das páginas.",
  "F2.MO.15":
    "Montar as campanhas nas plataformas de anúncio, com público, verba, anúncios e medição, e colocar no ar.",
  "F2.MO.16":
    "Olhar os números com frequência, pausar o que não funciona e trocar anúncios, público ou verba.",
  "F2.MO.17":
    "Procurar aberturas e anúncios que estão dando certo no mercado, para ter ideias novas.",
  "F2.MO.20": "Criar as páginas que recebem quem vem do conteúdo e guardam o contato da pessoa.",
  "F2.MO.21": "Definir sobre o que falar, em quais redes, com que frequência e com qual objetivo.",
  "F2.MO.22": "Orientar as gravações dos conteúdos: tema, roteiro, cenário e quantidade.",
  "F2.MO.23": "Cortar, legendar e finalizar os vídeos de conteúdo para publicar.",
  "F2.MO.24": "Criar as imagens e os carrosséis das redes sociais.",
  "F2.MO.25": "Escrever os roteiros e as legendas dos conteúdos.",
  "F2.MO.26":
    "Anotar o resultado dos conteúdos em cada rede, para repetir o que funciona e largar o que não funciona.",
  "F2.MO.30":
    "Organizar a busca ativa por clientes: quem procurar, por qual canal, quantas abordagens por dia e quem faz.",
  "F2.MO.31":
    "Escrever a primeira mensagem e as seguintes para falar com quem ainda não conhece a empresa.",
  "F2.MO.32":
    "Preparar um assistente de IA que ajude a começar e organizar as conversas de prospecção.",
  "F2.MO.33": "Montar a lista de empresas ou pessoas com o perfil certo para serem abordadas.",
  "F2.MO.34":
    "Ligar o número pela via oficial do WhatsApp, que traz menos risco de bloqueio em envios maiores.",
  "F2.MO.35":
    "Colocar o assistente de IA para funcionar e revisar as conversas, corrigindo o que ele errar.",
  "F2.MO.36":
    "Acompanhar quantas abordagens viram resposta, reunião e venda, para ajustar lista e mensagem.",
  "F2.MO.40":
    "Escrever como e quando pedir indicação a um cliente satisfeito, sem constranger ninguém.",
  "F2.MO.41":
    "Escrever a mensagem para quem já conhece a empresa: amigos, clientes antigos e seguidores.",
  // Fase 2 · Vendas
  "F2.VE.01":
    "Ver se a equipe responde rápido, segue o processo e não deixa contatos parados, e ajudar quem precisa.",
  "F2.VE.02":
    "Juntar quem anuncia e quem vende para dizer se os contatos são bons. O marketing usa a resposta para melhorar.",
  "F2.VE.03":
    "Treinar com a equipe as respostas para as desculpas mais comuns, como “está caro” e “vou pensar”.",
  "F2.VE.04":
    "Olhar quantos contatos viram reunião, proposta e venda, e achar a etapa em que mais se perde.",
  "F2.VE.05":
    "Melhorar uma etapa por vez: mais gente comparecendo, mais propostas aceitas e mais respostas no retorno.",
  "F2.VE.06":
    "Voltar a falar com quem parou de responder ou não comprou na época. Parte dessas pessoas ainda compra.",
  // Fase 2 · Sucesso do cliente
  "F2.CS.01":
    "Definir, para cada produto, o que fazer depois da venda para o cliente ter resultado e continuar comprando.",
  "F2.CS.02":
    "Receber bem quem acabou de comprar: boas-vindas, próximos passos e a primeira entrega sem demora.",
  "F2.CS.03":
    "Um caminho de 6 passos para acompanhar o cliente depois da compra, do combinado inicial até o suporte do dia a dia.",
  "F2.CS.04":
    "Separar os pedidos de ajuda em três grupos, do simples ao complexo, para responder rápido a maior parte deles.",
  "F2.CS.05":
    "Escrever como pedir o depoimento na hora certa, com perguntas que ajudem o cliente a contar o resultado.",
  "F2.CS.06":
    "Um roteiro para atender cliente irritado em 4 passos: ouvir, mostrar que entende, pedir desculpas e resolver.",
  "F2.CS.07":
    "Criar uma regra simples para o cliente indicar e ser reconhecido ou premiado por isso.",
  "F2.CS.08":
    "Medir se os clientes estão satisfeitos, usam o que compraram, continuam e quanto deixam na empresa.",
  "F2.CS.09":
    "Oferecer a quem já é cliente a renovação ou um produto maior. Costuma custar menos do que conquistar alguém novo.",
  // Fase 2 · Financeiro
  "F2.FI.01":
    "Ver quanto custou de verdade conquistar cada cliente, em cada canal, e se ficou dentro do limite combinado.",
  "F2.FI.02":
    "Conferir se o gasto e os contatos do mês estão no ritmo certo para bater a meta, sem susto no fim.",
  "F2.FI.03":
    "Reunir os resultados do mês: quanto entrou, quanto foi investido, quantos clientes vieram e o que faltou.",
  "F2.FI.04":
    "Refazer a conta de quanto cada cliente deixa na empresa, agora com vendas reais, e ajustar o limite de gasto.",
  "F2.FI.05": "Calcular em quantos meses o cliente devolve o que foi gasto para conquistá-lo.",
  "F2.FI.06":
    "Com os números na mão, escolher onde colocar mais dinheiro, onde manter e onde parar.",
  "F2.FI.07": "Acompanhar o dinheiro que entra e sai e cobrar as parcelas que passaram do prazo.",
  "F2.FI.08":
    "Conversar com o cliente sobre o que deu certo, o que não deu e o que muda no próximo mês.",
  "F2.FI.09": "Conferir se as metas ainda fazem sentido com os resultados reais e ajustar.",
  // Fase 3 · Produto
  "F3.PO.01":
    "Criar produtos ou serviços novos para quem já comprou, aumentando o que cada cliente deixa na empresa.",
  "F3.PO.02":
    "Manter sempre um teste de oferta ou preço no ar, para descobrir o que vende mais e com melhor margem.",
  "F3.PO.03":
    "A cada seis meses, conferir se a oferta ainda é forte diante do mercado e dos concorrentes.",
  "F3.PO.04": "Perguntar aos clientes o que falta e o que comprariam, antes de criar algo novo.",
  "F3.PO.05":
    "Planejar períodos com oferta especial e prazo para concentrar vendas em poucos dias.",
  // Fase 3 · Motores
  "F3.MO.01":
    "Cuidar das formas de atrair clientes que já funcionam, para o resultado não cair com o tempo.",
  "F3.MO.02":
    "Procurar públicos, formatos e canais ainda não testados e anotar as melhores ideias.",
  "F3.MO.03":
    "Aumentar o investimento aos poucos, conferindo o custo de cada cliente antes de subir de novo.",
  "F3.MO.04": "Colocar no ar campanhas para datas fortes, ofertas novas ou materiais novos.",
  "F3.MO.05":
    "Marcar no calendário as datas e ações de venda do ano, para preparar tudo com antecedência.",
  "F3.MO.06":
    "Testar uma plataforma ou um formato que a empresa ainda não usa, com verba e prazo definidos.",
  "F3.MO.07":
    "Com o primeiro canal funcionando, abrir outro com dono, meta e verba, para não depender de um só.",
  "F3.MO.08": "Colocar mais gente na busca ativa por clientes e testar outras mensagens e canais.",
  "F3.MO.09":
    "Cuidar para que nenhum canal traga mais da metade do faturamento. Se ele falhar, a empresa continua de pé.",
  // Fase 3 · Vendas
  "F3.VE.01":
    "Acompanhar o atendimento e os resultados de cada vendedor e corrigir cedo o que sair do combinado.",
  "F3.VE.02":
    "Treinar com a equipe as dúvidas e recusas que mais aparecem, usando conversas reais.",
  "F3.VE.03":
    "Comparar os números de cada etapa da venda com os meses anteriores e decidir o que melhorar.",
  "F3.VE.04":
    "Contratar e treinar vendedores quando já há mais contatos do que a equipe consegue atender bem.",
  "F3.VE.05":
    "Definir quanto cada vendedor precisa vender e quanto ganha por isso, com regra clara.",
  "F3.VE.06":
    "Estimar quanto deve entrar nos próximos meses, olhando as negociações abertas e a chance de cada uma.",
  "F3.VE.07":
    "Atualizar o manual de vendas com o que a equipe aprendeu: respostas, roteiros e bons exemplos.",
  "F3.VE.08": "Enviar mais contatos para quem vende melhor, sem sobrecarregar ninguém.",
  // Fase 3 · Sucesso do cliente
  "F3.CS.01": "Melhorar cada momento depois da compra, para gerar mais depoimentos e indicações.",
  "F3.CS.02":
    "Ver quantos clientes saem, quantos voltam a comprar e quanto deixam na empresa, e agir onde está pior.",
  "F3.CS.03":
    "Usar um assistente de IA para ajudar a responder clientes no WhatsApp, com uma pessoa aprovando no começo.",
  "F3.CS.04": "Escolher clientes com chance de comprar de novo e falar com eles na hora certa.",
  "F3.CS.05": "Perceber cedo quem está sumindo ou reclamando, para agir antes de perder o cliente.",
  "F3.CS.06":
    "Ampliar a indicação que já funciona: mais clientes convidados e acompanhamento dos resultados.",
  "F3.CS.07":
    "Criar um grupo ou clube em que os clientes trocam experiências e ficam mais próximos da empresa.",
  // Fase 3 · Financeiro
  "F3.FI.01":
    "Definir metas com número e prazo para o trimestre e para o ano, divididas em passos menores.",
  "F3.FI.02":
    "Ver quanto sobra de verdade em cada produto, depois de todos os custos, em um resumo simples de ganhos e gastos.",
  "F3.FI.03":
    "Conferir se cada cliente deixa bem mais do que custou para chegar, e atualizar o limite de gasto.",
  "F3.FI.04": "Decidir quanto cada área pode gastar no ano, de acordo com as metas.",
  "F3.FI.05":
    "Estimar o faturamento dos próximos meses para planejar contratações, compras e investimentos.",
  "F3.FI.06":
    "Definir quanto guardar para meses ruins e quanto do lucro volta para fazer a empresa crescer.",
  // Fase 3 · Gestão
  "F3.GT.01":
    "Escrever o passo a passo das 5 rotinas mais importantes, para qualquer pessoa treinada conseguir fazer.",
  "F3.GT.02":
    "Listar o que o dono faz hoje e separar o que só ele pode fazer do que outra pessoa pode assumir.",
  "F3.GT.03":
    "Definir o cargo, o perfil da pessoa e como ela será recebida e treinada nas primeiras semanas.",
  "F3.GT.04": "Deixar claro quem cuida de quê, para nada ficar sem dono nem ser feito duas vezes.",
  "F3.GT.05":
    "Marcar reuniões fixas, com pauta curta, para acompanhar a semana, o mês e o trimestre.",
  "F3.GT.06":
    "Dividir a meta da empresa em metas por área e por pessoa, para cada um saber a sua parte.",
  "F3.GT.07":
    "Passar duas semanas com o dono longe da rotina, para descobrir o que ainda depende só dele.",
};

/** A explicação da ação. Ação criada ou renomeada pela agência não mostra texto que pode ser de outra coisa. */
export function oQueSignifica(
  acao: Pick<AcaoDaTrilha, "id" | "titulo" | "propria">,
): string | null {
  if (acao.propria) return null;
  if (ACOES_BASE.find((a) => a.id === acao.id)?.titulo !== acao.titulo) return null;
  return TEXTOS[acao.id] ?? null;
}
