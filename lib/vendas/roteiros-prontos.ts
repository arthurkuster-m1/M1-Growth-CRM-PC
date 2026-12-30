/**
 * OS ROTEIROS PRONTOS: um por método (SPIN, CLOSER, Sandler e Challenger) e o básico. São a estrutura de partida:
 * a empresa cria o dela em cima. Texto escrito para o app. O `id` fica gravado no tipo de agendamento: não se troca.
 * O título de cada etapa começa com uma palavra que o modo reunião conhece (`MOMENTO_DA_ETAPA`).
 */
import { ROTEIRO_PRONTO, type EtapaDoRoteiro } from "./roteiro";

export interface RoteiroPronto {
  id: string;
  nome: string;
  /** O id do método em `metodos.ts`; `null` = não segue um método. */
  metodo: string | null;
  resumo: string;
  etapas: readonly EtapaDoRoteiro[];
}

export const ROTEIRO_BASICO = "pronto-basico";

export const ROTEIROS_PRONTOS: readonly RoteiroPronto[] = [
  {
    id: "pronto-spin",
    nome: "SPIN",
    metodo: "spin",
    resumo: "Para quem ainda não vê o tamanho do problema. Pergunta muito antes de apresentar.",
    etapas: [
      {
        titulo: "Abertura",
        falas: [
          "Oi, [nome], que bom falar com você. Antes de mostrar qualquer coisa, quero entender como funciona aí. Faço algumas perguntas e, se eu puder ajudar, te mostro como. Pode ser?",
        ],
      },
      {
        titulo: "Diagnóstico: situação",
        falas: [
          "Vi que vocês [o que você viu antes da reunião]. Como funciona hoje a parte de [assunto]?",
          "Quem cuida disso no dia a dia? E há quanto tempo é assim?",
        ],
      },
      {
        titulo: "Diagnóstico: problema",
        falas: [
          "Nessa rotina, qual parte mais te dá dor de cabeça?",
          "Me conta da última vez que isso aconteceu. É sempre assim?",
        ],
      },
      {
        titulo: "Impacto: o que isso causa",
        falas: [
          "E quando isso acontece, o que vem depois: perde cliente, tempo ou dinheiro?",
          "Vamos fazer uma conta rápida? Se são [quantidade] por semana e cada um vale [valor], quanto isso dá no mês?",
          "Se ficar igual pelos próximos seis meses, como você imagina que vai estar?",
        ],
      },
      {
        titulo: "Resumo: o que mudaria",
        falas: [
          "Então hoje acontece [problema], e isso custa [impacto]. Entendi certo?",
          "Se isso estivesse resolvido, o que mudaria primeiro para vocês?",
        ],
      },
      {
        titulo: "Solução",
        falas: [
          "Você disse que queria [o que a pessoa respondeu]. Para chegar lá são três passos: [passo 1], [passo 2] e [passo 3].",
          "O primeiro passo já cuida de [problema]. Faz sentido para o seu caso?",
        ],
      },
      {
        titulo: "Investimento",
        falas: [
          "O investimento é de [valor], e inclui [o que está incluso]. Pela conta que fizemos, o problema custa perto de [impacto] por mês. Como isso fica para você?",
        ],
      },
      {
        titulo: "Objeções",
        falas: [
          "Faz sentido pensar nisso. O que mais pesa para você: o valor, o momento ou se vai funcionar aí?",
          "Se a gente resolver essa parte, ficou mais alguma dúvida?",
        ],
      },
      {
        titulo: "Fechamento",
        falas: [
          "Pelo que a gente conversou, faz sentido começar por [passo 1]. Te mando o contrato hoje e deixamos o primeiro encontro marcado para [data]. Pode ser?",
        ],
      },
    ],
  },
  {
    id: "pronto-closer",
    nome: "CLOSER",
    metodo: "closer",
    resumo: "Para quem já procurou você. Vai do motivo da conversa até depois do sim.",
    etapas: [
      {
        titulo: "Abertura",
        falas: [
          "Oi, [nome], tudo bem? Quero usar esse tempo para entender o seu caso e ver se consigo ajudar. Se fizer sentido, no fim te mostro como seria. Combinado?",
        ],
      },
      {
        titulo: "Motivo da conversa",
        falas: [
          "O que fez você me chamar justamente agora?",
          "E onde você quer chegar? Se daqui a [prazo] tudo desse certo, como estaria?",
        ],
      },
      {
        titulo: "Resumo: o nome do problema",
        falas: [
          "Deixa eu ver se entendi. Hoje você está em [situação], quer chegar em [objetivo], e o que trava é [problema]. É isso?",
        ],
      },
      {
        titulo: "Diagnóstico: o que já tentou",
        falas: [
          "O que você já fez para resolver isso? E o que faltou para dar certo?",
          "Tem mais alguma coisa que você tentou? Quanto tempo e quanto dinheiro foi nisso?",
          "Então o que não pode se repetir desta vez é [o que faltou]. Certo?",
        ],
      },
      {
        titulo: "Solução: aonde você vai chegar",
        falas: [
          "Imagina [o dia a dia da pessoa com o problema resolvido]. É para lá que a gente vai.",
          "O caminho tem três passos: [passo 1], [passo 2] e [passo 3]. E o que faltou da outra vez a gente resolve com [diferencial].",
          "O que você achou até aqui?",
        ],
      },
      {
        titulo: "Investimento",
        falas: [
          "Para fazer tudo isso, o investimento é de [valor]. Você prefere à vista ou em [parcelas]?",
        ],
      },
      {
        titulo: "Objeções: tire as dúvidas",
        falas: [
          "Entendo. Para eu te ajudar a pensar: o que mais pesa é o valor, o momento ou se serve para você?",
          "E se [dúvida] estivesse resolvida, você seguiria?",
        ],
      },
      {
        titulo: "Fechamento",
        falas: [
          "Ótimo, então vamos começar. Te mando agora o contrato e o link do pagamento, e já marcamos o primeiro encontro para [data].",
        ],
      },
      {
        titulo: "Fechamento: depois do sim",
        falas: [
          "Que bom ter você com a gente. Pelo que você contou, resolver [problema] agora vai te dar [ganho].",
          "Hoje mesmo você recebe [primeira entrega]. Qualquer dúvida até lá, fala direto comigo.",
        ],
      },
    ],
  },
  {
    id: "pronto-sandler",
    nome: "Sandler",
    metodo: "sandler",
    resumo:
      "Para quem ouve muito “vou pensar”. A dor, o dinheiro e quem decide vêm antes da proposta.",
    etapas: [
      {
        titulo: "Abertura: confiança",
        falas: [
          "Oi, [nome], que bom falar com você. Ainda não sei se a gente é a melhor opção para o seu caso. Vamos descobrir juntos?",
        ],
      },
      {
        titulo: "Abertura: o combinado",
        falas: [
          "Temos [tempo] hoje. Eu te faço algumas perguntas, você me faz as suas, e no fim me diz sim, não, ou a gente marca o próximo passo. Se for não, pode falar sem medo. Tudo bem assim?",
          "O que não pode faltar nessa conversa para ela valer a pena para você?",
        ],
      },
      {
        titulo: "Diagnóstico: a dor",
        falas: [
          "O que está acontecendo hoje que fez você querer conversar?",
          "Há quanto tempo está assim? E o que isso já mudou no negócio?",
          "E para você, como é lidar com isso?",
        ],
      },
      {
        titulo: "Investimento: quanto cabe",
        falas: [
          "Você já pensou em quanto pode investir para resolver isso?",
          "Projetos assim ficam entre [valor menor] e [valor maior]. Cabe no que você imaginava?",
        ],
      },
      {
        titulo: "Diagnóstico: quem decide",
        falas: [
          "Quando vocês contrataram algo parecido, como foi a decisão? Quem mais participou?",
          "Até quando você quer ter isso resolvido?",
        ],
      },
      {
        titulo: "Solução",
        falas: [
          "Você disse que o pior é [dor], então começo por aí. A gente faz [passo 1], e o que muda é [resultado]. Isso resolveria?",
          "O segundo ponto era [outra dor]. Para isso, [passo 2]. Ficou alguma dúvida nessa parte?",
        ],
      },
      {
        titulo: "Objeções",
        falas: [
          "Que bom que você falou. O que te faz pensar nisso agora?",
          "Se a gente ajustar [ponto], muda alguma coisa para você, ou tem outro motivo?",
        ],
      },
      {
        titulo: "Fechamento",
        falas: [
          "No começo a gente combinou de terminar com um sim, um não ou um próximo passo. Pelo que você viu, qual é o seu?",
          "Certo, então o próximo passo é [próximo passo], no dia [data].",
        ],
      },
      {
        titulo: "Fechamento: depois do sim",
        falas: [
          "Antes de a gente começar: tem alguma coisa que, amanhã, poderia te fazer repensar?",
          "Combinado. Até [data] você recebe [primeira entrega].",
        ],
      },
    ],
  },
  {
    id: "pronto-challenger",
    nome: "Challenger",
    metodo: "challenger",
    resumo: "Para quem acha que já sabe do que precisa. Ensina algo novo e conduz a decisão.",
    etapas: [
      {
        titulo: "Abertura",
        falas: [
          "Oi, [nome], tudo bem? Antes da reunião eu olhei [o que você analisou] e achei uma coisa que vale te mostrar. Posso começar por ela?",
        ],
      },
      {
        titulo: "Diagnóstico: o cenário",
        falas: [
          "Quem é da sua área costuma me contar três coisas: [desafio 1], [desafio 2] e [desafio 3]. Qual delas mais parece com vocês?",
          "Me dá um exemplo de como isso aparece aí?",
        ],
      },
      {
        titulo: "Impacto: o que quase ninguém vê",
        falas: [
          "Quase todo mundo tenta resolver isso com [solução comum]. O que eu vejo é que o problema costuma estar em [causa que ninguém olha].",
          "No seu caso, eu reparei que [fato que você viu]. Você já tinha olhado por esse lado?",
        ],
      },
      {
        titulo: "Impacto: a conta",
        falas: [
          "Vamos pôr em números? Se [quantidade] por mês se perde assim, e cada um vale [valor], são [total] por mês.",
          "O que você faria com esse valor de volta?",
        ],
      },
      {
        titulo: "Apresentação: um jeito novo",
        falas: [
          "Para resolver de verdade, o que precisa existir é [o que precisa mudar], antes mesmo de [solução comum]. Concorda?",
        ],
      },
      {
        titulo: "Solução: do seu jeito",
        falas: [
          "Para você, que cuida de [área da pessoa], o que muda é [ganho para ela].",
          "A gente faz isso em três passos: [passo 1], [passo 2] e [passo 3].",
        ],
      },
      {
        titulo: "Investimento",
        falas: [
          "O investimento é de [valor]. Perto do que se perde hoje, ele se paga em [prazo]. Vamos seguir com o plano completo?",
        ],
      },
      {
        titulo: "Objeções",
        falas: [
          "Entendo. Para baixar o valor, eu preciso tirar uma parte. O que é menos importante para você agora?",
          "Se o ponto não for o valor, me conta: o que ainda não te convenceu?",
        ],
      },
      {
        titulo: "Fechamento",
        falas: [
          "Minha sugestão é começar por [passo 1] já em [data], porque é onde se perde mais. Te mando o contrato hoje. Quem mais precisa ver antes de a gente começar?",
        ],
      },
    ],
  },
  {
    id: ROTEIRO_BASICO,
    nome: "Básico",
    metodo: null,
    resumo: "Uma reunião de vendas simples, do começo ao fim, sem seguir um método.",
    etapas: ROTEIRO_PRONTO,
  },
];

export const roteiroPronto = (id: string | null | undefined): RoteiroPronto | undefined =>
  ROTEIROS_PRONTOS.find((r) => r.id === id);
