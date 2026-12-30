/**
 * A BASE DA AGÊNCIA: as objeções que aparecem em quase todo negócio, com a resposta pronta para adaptar, e os erros
 * comuns de cada tipo (as opções erradas da múltipla escolha). Texto escrito para o app. A empresa ajusta ou esconde
 * qualquer uma sem mexer aqui (`banco.ts`). A `chave` vai para o banco de dados: não se troca.
 */
import type { TipoDeObjecao } from "./objecoes";

export interface ObjecaoDaBase {
  chave: `base:${string}`;
  tipo: TipoDeObjecao;
  /** Como a pessoa fala. */
  objecao: string;
  /** O que ela quer dizer de verdade. */
  significado: string;
  /** Reconhece e mostra outro lado. */
  resposta: string;
  /** A pergunta que devolve a conversa. */
  pergunta: string;
  /** O que não dizer. */
  evitar: string;
}

export const BASE_DE_OBJECOES: readonly ObjecaoDaBase[] = [
  // ── preço ──
  {
    chave: "base:esta-caro",
    tipo: "preco",
    objecao: "Está caro.",
    significado: "Ainda não vi motivo para pagar isso, ou estou comparando com outra coisa.",
    resposta:
      "Entendo, é um valor para pensar com calma. Quero ter certeza de que estamos comparando a mesma coisa.",
    pergunta:
      "Caro em relação a quê: a outra proposta que você viu ou ao que você tinha planejado?",
    evitar: "Que isso, é baratinho pelo que entrega.",
  },
  {
    chave: "base:sem-dinheiro",
    tipo: "preco",
    objecao: "Não tenho esse dinheiro agora.",
    significado: "Pode ser caixa de verdade, ou um jeito educado de dizer que não é prioridade.",
    resposta:
      "Obrigado por falar abertamente. Não quero que isso aperte o seu mês. Vamos separar o que é valor do que é forma de pagar.",
    pergunta: "Se o pagamento coubesse no seu mês, você começaria, ou ainda ficaria alguma dúvida?",
    evitar: "Passa no cartão que depois você se vira.",
  },
  {
    chave: "base:achei-mais-barato",
    tipo: "preco",
    objecao: "Achei outro mais barato.",
    significado: "Para mim os dois parecem iguais. Me mostre a diferença.",
    resposta:
      "Faz sentido comparar, eu também compararia. O preço só ajuda a decidir quando as duas propostas entregam a mesma coisa.",
    pergunta: "O que está incluso na outra proposta? Vamos olhar lado a lado o que muda para você.",
    evitar: "Esse concorrente é ruim, todo mundo reclama deles.",
  },
  {
    chave: "base:tem-desconto",
    tipo: "preco",
    objecao: "Você consegue fazer um desconto?",
    significado: "Tenho interesse e quero sentir que fiz um bom negócio.",
    resposta:
      "Consigo ajustar o que está incluso para chegar em outro valor. O que eu não faço é cobrar menos pela mesma entrega, porque aí alguém sai perdendo.",
    pergunta: "O que está na proposta que você sente que não precisa agora?",
    evitar: "Faço vinte por cento, mas só se fechar hoje.",
  },
  {
    chave: "base:cobre-o-preco",
    tipo: "preco",
    objecao: "Vou ver se o outro cobre o seu preço.",
    significado: "Quero pagar menos e ainda não sei dizer o que muda entre os dois.",
    resposta:
      "É justo comparar. Só vale olhar o que cada um entrega, porque o preço costuma mudar justamente por causa disso.",
    pergunta: "Se os dois custassem a mesma coisa, qual você escolheria? E por quê?",
    evitar: "Me fala quanto ele cobrou que eu faço por menos.",
  },
  // ── confiança ──
  {
    chave: "base:ja-tentei",
    tipo: "confianca",
    objecao: "Já tentei algo parecido e não deu certo.",
    significado: "Tenho medo de errar de novo.",
    resposta:
      "Faz sentido você estar com o pé atrás. Antes de falar do meu trabalho, quero entender o que aconteceu, para você não repetir a mesma história.",
    pergunta: "O que faltou da última vez: resultado, acompanhamento ou combinado claro?",
    evitar: "Com a gente é diferente, pode confiar.",
  },
  {
    chave: "base:funciona-mesmo",
    tipo: "confianca",
    objecao: "Isso funciona mesmo?",
    significado: "Preciso de prova, não de promessa.",
    resposta:
      "Boa pergunta para fazer antes de fechar. Posso te mostrar um caso parecido com o seu, e também o que não dependeu de nós para dar certo.",
    pergunta: "O que você precisaria ver para ficar seguro de que serve para o seu caso?",
    evitar: "Funciona para todo mundo, resultado garantido.",
  },
  {
    chave: "base:nao-conheco",
    tipo: "confianca",
    objecao: "Não conheço a empresa de vocês.",
    significado: "Quem são vocês e o que acontece se der errado?",
    resposta:
      "Normal, estamos nos conhecendo agora. Posso te contar quem cuida do seu caso, como é o começo e o que fica combinado por escrito.",
    pergunta:
      "O que mais te deixaria tranquilo: falar com um cliente nosso ou ver o contrato antes?",
    evitar: "Somos os melhores da região, pode pesquisar.",
  },
  {
    chave: "base:tem-garantia",
    tipo: "confianca",
    objecao: "E se não der resultado?",
    significado: "Quero saber quem fica com o risco.",
    resposta:
      "É justo querer saber isso antes. Vou te mostrar o que garantimos, o que depende de você e o que fazemos se algo sair do previsto.",
    pergunta: "Para você, o que precisaria acontecer nos primeiros meses para ter valido a pena?",
    evitar: "Impossível não dar resultado.",
  },
  {
    chave: "base:serve-para-mim",
    tipo: "confianca",
    objecao: "Não sei se isso serve para o meu tipo de negócio.",
    significado: "O meu caso tem particularidades. Você entende delas?",
    resposta:
      "Todo negócio tem o seu jeito, e é bom você perguntar. Uma parte do trabalho é igual para todo mundo, e outra a gente adapta. Quero te mostrar qual é qual.",
    pergunta: "O que é diferente no seu negócio que eu não posso deixar passar?",
    evitar: "Serve para qualquer negócio, é tudo igual.",
  },
  // ── tempo ──
  {
    chave: "base:sem-tempo",
    tipo: "tempo",
    objecao: "Não tenho tempo para isso.",
    significado: "Já estou no limite. Isso vai virar mais trabalho para mim?",
    resposta:
      "Imagino, e a última coisa que quero é te dar mais uma tarefa. Deixa eu te mostrar quanto do seu tempo isso pede de verdade.",
    pergunta: "Hoje, quanto tempo por semana esse problema já toma de você?",
    evitar: "Todo mundo tem tempo, é questão de organização.",
  },
  {
    chave: "base:correria",
    tipo: "tempo",
    objecao: "Agora estou na correria, me chama mais para frente.",
    significado: "Não vi por que isso merece espaço na minha semana.",
    resposta:
      "Tranquilo, não quero atrapalhar. Só quero marcar de um jeito que faça sentido, e não te chamar à toa.",
    pergunta: "O que vai estar diferente mais para frente que torna mais fácil olhar isso?",
    evitar: "É rapidinho, me dá só cinco minutos.",
  },
  {
    chave: "base:demora-muito",
    tipo: "tempo",
    objecao: "Vai demorar muito para dar resultado.",
    significado: "Tenho medo de pagar e ficar esperando sem ver nada.",
    resposta:
      "Entendo a pressa. O resultado cheio leva um tempo, e no caminho existem sinais que mostram se estamos indo bem. Eu te digo quais são.",
    pergunta: "Qual é o primeiro sinal que faria você dizer: está andando?",
    evitar: "Em poucos dias você já vê tudo mudar.",
  },
  // ── prioridade ──
  {
    chave: "base:vou-pensar",
    tipo: "prioridade",
    objecao: "Vou pensar e te aviso.",
    significado: "Tem uma dúvida que ainda não te contei.",
    resposta:
      "Claro, é uma decisão para tomar com calma. Normalmente, quando alguém quer pensar, sobrou um ponto em aberto, e eu posso ajudar com ele agora.",
    pergunta: "O que pesa mais na sua dúvida: o valor, o momento ou se serve para você?",
    evitar: "Pensar no quê? Está tudo explicado.",
  },
  {
    chave: "base:nao-e-prioridade",
    tipo: "prioridade",
    objecao: "Isso não é prioridade agora.",
    significado: "Não senti quanto esse problema me custa.",
    resposta:
      "Pode ser que não seja mesmo, e tudo bem. Só vale conferir quanto custa deixar como está, para você decidir com o número na mão.",
    pergunta: "Se nada mudar nos próximos seis meses, o que acontece?",
    evitar: "Se não fizer agora, vai se arrepender.",
  },
  {
    chave: "base:manda-por-mensagem",
    tipo: "prioridade",
    objecao: "Me manda por mensagem que eu vejo.",
    significado: "Quero encerrar a conversa sem dizer não.",
    resposta:
      "Mando sim. Para não te encher de coisa, prefiro mandar só o que responde à sua dúvida.",
    pergunta: "O que você quer ver primeiro: valor, como funciona ou um exemplo?",
    evitar: "Mandar o catálogo inteiro e esperar.",
  },
  {
    chave: "base:mes-que-vem",
    tipo: "prioridade",
    objecao: "Mês que vem a gente vê.",
    significado: "Gostei, mas nada me obriga a decidir agora.",
    resposta:
      "Podemos ver mês que vem, sim. Só quero entender se é o melhor momento ou só o mais confortável.",
    pergunta: "O que precisa acontecer até lá para você dizer sim ou não?",
    evitar: "Mês que vem o preço sobe.",
  },
  // ── já tem ──
  {
    chave: "base:ja-tenho-quem-faca",
    tipo: "ja_tem",
    objecao: "Já tenho quem faça.",
    significado: "Trocar dá trabalho. Precisaria valer muito.",
    resposta:
      "Que bom que isso já está sendo cuidado. Não quero que você troque por trocar. Se estiver tudo certo, fica como está.",
    pergunta: "Se você pudesse melhorar uma coisa no que tem hoje, qual seria?",
    evitar: "Aposto que eles não fazem direito.",
  },
  {
    chave: "base:faco-sozinho",
    tipo: "ja_tem",
    objecao: "Eu mesmo faço isso aqui.",
    significado: "Já dou conta, ou acho que ninguém vai fazer como eu.",
    resposta:
      "Dá para ver que você conhece bem o assunto. A pergunta é se essa é a melhor forma de usar o seu tempo hoje.",
    pergunta: "Se isso saísse das suas mãos, o que você faria com essas horas?",
    evitar: "Sozinho você nunca vai crescer.",
  },
  {
    chave: "base:contrato-em-andamento",
    tipo: "ja_tem",
    objecao: "Tenho contrato com outra empresa até o fim do ano.",
    significado: "Agora não posso, mas talvez depois.",
    resposta:
      "Respeito o combinado de vocês. Podemos usar esse tempo para você chegar no fim do contrato sabendo o que quer renovar e o que quer mudar.",
    pergunta: "Quando você costuma decidir se renova?",
    evitar: "Cancela, a multa nem deve ser alta.",
  },
  // ── decisor ──
  {
    chave: "base:falar-com-socio",
    tipo: "decisor",
    objecao: "Preciso falar com meu sócio.",
    significado: "Não decido só, ou preciso de apoio para defender a ideia.",
    resposta:
      "Perfeito, é importante que vocês dois estejam de acordo. Contar tudo de memória é difícil, e ele pode ter dúvidas que só eu consigo responder.",
    pergunta: "Vamos marcar uma conversa rápida nós três? O que ele costuma perguntar primeiro?",
    evitar: "Mas quem manda aí é você ou ele?",
  },
  {
    chave: "base:falar-com-familia",
    tipo: "decisor",
    objecao: "Vou conversar em casa antes.",
    significado: "Essa decisão mexe com mais gente, e quero apoio.",
    resposta:
      "Faz muito bem, é uma decisão que envolve a casa. Posso te ajudar a levar a informação completa, para a conversa ser fácil.",
    pergunta: "Se dependesse só de você, faria sentido? E o que você acha que vão te perguntar?",
    evitar: "Fecha agora e depois você conta.",
  },
  {
    chave: "base:quem-decide-e-outro",
    tipo: "decisor",
    objecao: "Não sou eu que decido isso.",
    significado: "Posso ajudar, mas não posso dizer sim.",
    resposta:
      "Obrigado por me avisar. Você conhece a rotina melhor do que ninguém, e isso ajuda muito a montar algo que faça sentido para quem decide.",
    pergunta: "Como costuma ser uma decisão dessas aí, e quem mais participa?",
    evitar: "Então me passa o contato de quem manda.",
  },
];

/** O que costuma dar errado em cada tipo: as opções erradas da múltipla escolha, com o porquê. */
export const ERROS_COMUNS: Readonly<
  Record<TipoDeObjecao, ReadonlyArray<{ texto: string; porque: string }>>
> = {
  preco: [
    {
      texto: "Consigo tirar vinte por cento se você fechar comigo ainda hoje. Posso mandar o link?",
      porque:
        "O desconto na hora diz que o preço era inventado, e você nem soube qual era a dúvida.",
    },
    {
      texto:
        "Vou te mostrar de novo tudo o que está incluso, item por item, para você ver que vale.",
      porque:
        "Repetir a lista não responde à dúvida. Primeiro descubra com o que a pessoa compara.",
    },
    {
      texto: "Entendo. Quando couber no seu bolso você me procura, a porta está sempre aberta.",
      porque: "Você desistiu na primeira frase, sem saber se o problema era mesmo o valor.",
    },
    {
      texto: "Caro é continuar perdendo dinheiro todo mês do jeito que você está hoje, concorda?",
      porque: "Soa como bronca. A pessoa se defende e para de contar o que pensa.",
    },
  ],
  confianca: [
    {
      texto: "Pode ficar tranquilo, com a gente dá certo sempre. Nenhum cliente nosso reclamou.",
      porque: "Promessa grande demais aumenta a desconfiança. Prova convence, garantia vazia não.",
    },
    {
      texto: "Quem te atendeu antes era fraco. Aqui a equipe é muito melhor, você vai ver.",
      porque: "Falar mal de outro não prova nada sobre você e faz a pessoa se sentir culpada.",
    },
    {
      texto: "Vou te mandar todos os nossos depoimentos e o portfólio completo para você olhar.",
      porque:
        "Prova demais e sem relação com o medo dela vira barulho. Pergunte antes o que falta.",
    },
    {
      texto: "Entendo a dúvida, mas em algum momento você vai ter que confiar em alguém, né?",
      porque: "Põe a culpa na pessoa. O medo continua lá, agora sem ser dito.",
    },
  ],
  tempo: [
    {
      texto: "É super rápido, não dá trabalho nenhum. A gente começa amanhã e você nem percebe.",
      porque: "Diminui o problema dela e promete o que talvez não cumpra.",
    },
    {
      texto: "Sem problema, te chamo daqui a uns meses para ver como você está, combinado?",
      porque: "Sem motivo e sem data, essa conversa não volta.",
    },
    {
      texto: "Mas você precisa arrumar tempo, porque o seu concorrente já está fazendo isso.",
      porque: "Pressiona pelo medo e não mostra quanto tempo a solução pede.",
    },
    {
      texto: "Então deixa eu te explicar tudo agora, bem resumido, em uns quinze minutos.",
      porque: "Ela disse que não tem tempo, e você pediu mais tempo.",
    },
  ],
  prioridade: [
    {
      texto: "Tudo bem, fico à disposição. Quando decidir, é só me mandar uma mensagem aqui.",
      porque: "Encerra sem descobrir a dúvida e sem combinar o próximo passo.",
    },
    {
      texto: "Só tenho mais uma vaga nesse valor, então o ideal é você decidir ainda hoje.",
      porque: "Urgência inventada queima a confiança. Só fale de prazo quando ele existir.",
    },
    {
      texto: "Mas eu já expliquei tudo. Faltou o quê para você conseguir se decidir agora?",
      porque: "Soa como cobrança. A pessoa fecha a conversa em vez de contar a dúvida.",
    },
    {
      texto: "Vou te mandar a apresentação completa e os vídeos, e você olha com calma depois.",
      porque: "Mais material raramente decide. O que falta é uma pergunta.",
    },
  ],
  ja_tem: [
    {
      texto: "Eu conheço o trabalho deles e, sinceramente, você está pagando por muito pouco.",
      porque: "Critica uma escolha que foi dela. A reação natural é defender quem ela contratou.",
    },
    {
      texto: "Que pena. Se um dia não der certo com eles, lembra da gente e me chama, tá bom?",
      porque: "Sai da conversa sem saber se ela está satisfeita.",
    },
    {
      texto: "Faço pela metade do preço que você paga hoje, é só me mandar o contrato deles.",
      porque: "Entra na briga por preço antes de saber se existe um problema.",
    },
    {
      texto: "Deixa eu te mostrar as dez coisas que nós fazemos e que eles com certeza não fazem.",
      porque: "Você está supondo. Pergunte o que ela melhoraria antes de comparar.",
    },
  ],
  decisor: [
    {
      texto: "Fecha comigo agora para garantir a condição e depois você explica para eles.",
      porque: "Empurra a pessoa a esconder a decisão. Dá cancelamento e quebra a confiança.",
    },
    {
      texto: "Claro, conversa com calma e me retorna quando vocês tiverem uma resposta.",
      porque: "A venda passa a depender de alguém que nunca ouviu a sua explicação.",
    },
    {
      texto: "Mas você não tem autonomia para decidir uma coisa dessas por conta própria?",
      porque: "Mexe com o orgulho da pessoa e a põe contra você.",
    },
    {
      texto: "Vou te mandar um resumo bem completo e você encaminha para a pessoa, pode ser?",
      porque: "Melhor que nada, mas ninguém responde às dúvidas dela. Proponha conversar juntos.",
    },
  ],
  outra: [
    {
      texto: "Entendi, mas olha só: deixa eu te contar mais uma vantagem que eu ainda não falei.",
      porque: "Muda de assunto. A pessoa percebe que não foi ouvida.",
    },
    {
      texto: "Tudo bem, fico à disposição. Qualquer coisa você tem o meu contato aqui, combinado?",
      porque: "Encerra sem entender o motivo e sem próximo passo.",
    },
    {
      texto: "Isso não é problema nenhum. Todo mundo fala isso no começo e depois muda de ideia.",
      porque: "Diminui a preocupação dela em vez de responder.",
    },
    {
      texto: "Se eu melhorar a condição para você, a gente consegue fechar isso ainda hoje?",
      porque: "Oferece desconto sem saber se a dúvida era preço.",
    },
  ],
};
