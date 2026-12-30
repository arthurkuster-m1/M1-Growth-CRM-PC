/** SANDLER e CHALLENGER em lições curtas, no formato de `metodos.ts`. Texto escrito para o app. */
import type { Metodo } from "./metodos";

export const SANDLER: Metodo = {
  id: "sandler",
  nome: "Sandler",
  autor: "David Sandler",
  resumo:
    "Sete passos para descobrir cedo se há negócio: a dor, o dinheiro e quem decide vêm antes da proposta.",
  quando: "Use quando você ouve muito “vou pensar” ou faz proposta para quem não pode comprar.",
  licoes: [
    {
      id: "vendas-sandler-confianca",
      letra: "1",
      etapa: "Abertura",
      nome: "Confiança",
      ideia: "Conversem de igual para igual.",
      explicacao:
        "Quem vende costuma entrar pedindo licença, e a pessoa entra na defensiva. Aqui os dois estão avaliando: ela vê se você serve, e você vê se consegue ajudar.\n\nFale no ritmo dela, use palavras simples e diga com sinceridade que talvez não sirva. Isso baixa a guarda.",
      fale: "Ainda não sei se a gente é a melhor opção para você. Vamos descobrir juntos?",
      evite: "Concordar com tudo só para agradar.",
      cena: "A pessoa entra na reunião de braços cruzados e diz: “pode vender o seu peixe”. O que responder?",
      certa: {
        texto: "Antes do peixe, quero ver se você precisa dele. Posso fazer duas perguntas?",
        porque: "Leve e honesto. A pessoa sai da defesa, porque você não tentou vender.",
      },
      erradas: [
        {
          texto: "Claro! Somos líderes na região e atendemos mais de duzentas empresas.",
          porque: "Fez exatamente o que ela esperava, e os braços continuam cruzados.",
        },
        {
          texto: "Imagina, não vim vender nada, é só uma conversa.",
          porque: "Os dois sabem que não é verdade. A confiança começa errada.",
        },
      ],
    },
    {
      id: "vendas-sandler-combinado",
      letra: "2",
      etapa: "Abertura",
      nome: "Combinado do começo",
      ideia: "Acertem as regras da conversa antes de começar.",
      explicacao:
        "Combine o tempo, o que cada um quer saber e o que acontece no fim. No Sandler, o final tem três saídas aceitas: um sim, um não, ou um próximo passo com data.\n\nO “vou pensar” solto fica de fora, com o acordo dos dois.",
      fale: "No fim, me diz sim, não, ou a gente marca o próximo passo. Se for não, pode falar sem medo. Tudo bem assim?",
      evite: "Fazer o combinado sozinho, sem esperar a pessoa concordar.",
      cena: "Você já perdeu muitas vendas no “vou pensar e te aviso”. O que muda no começo da reunião?",
      certa: {
        texto:
          "Pedir que, no fim, ela diga sim, não ou marque o próximo passo, e esperar ela concordar.",
        porque: "O acordo vem antes, com calma. No fim, você só lembra o que foi combinado.",
      },
      erradas: [
        {
          texto: "Avisar que a condição especial só vale para quem decidir hoje.",
          porque: "É pressão, e a pessoa passa a reunião inteira pensando em se proteger.",
        },
        {
          texto: "Não falar nada do fim, para a conversa seguir mais solta.",
          porque: "É assim que o “vou pensar” aparece.",
        },
      ],
    },
    {
      id: "vendas-sandler-dor",
      letra: "3",
      etapa: "Diagnóstico",
      nome: "Dor",
      ideia: "Desça do problema até o que ele causa na vida da pessoa.",
      explicacao:
        "A dor tem três andares. O problema: “faltam clientes”. O efeito no negócio: “sobra horário e o caixa aperta”. O efeito na pessoa: “não durmo no dia do aluguel”.\n\nPergunte com calma até chegar ao terceiro. Sem uma dor de verdade, não há venda, e tudo bem encerrar ali.",
      fale: "E quando o mês fecha assim, como isso pega para você?",
      evite: "Parar no primeiro problema e já apresentar a solução.",
      cena: "A pessoa diz: “minha agenda está com muitos horários vazios”. Como descer mais um andar?",
      certa: {
        texto: "Há quanto tempo está assim? E o que isso já mudou no caixa?",
        porque: "Sai do problema e chega ao efeito no negócio. O próximo andar é ela.",
      },
      erradas: [
        {
          texto: "Nós enchemos agendas todos os dias. Deixa eu te mostrar como.",
          porque: "Você ainda está no primeiro andar e já começou a apresentar.",
        },
        {
          texto: "Nossa, então você deve estar desesperada!",
          porque: "Você decidiu o que ela sente. Pergunte, e deixe que ela diga.",
        },
      ],
    },
    {
      id: "vendas-sandler-dinheiro",
      letra: "4",
      etapa: "Investimento",
      nome: "Dinheiro",
      ideia: "Fale de orçamento antes da proposta.",
      explicacao:
        "Depois de entender a dor, pergunte com naturalidade quanto a pessoa pensa em investir. Se ela não souber, dê uma faixa verdadeira e veja a reação.\n\nÉ melhor descobrir agora que não cabe do que depois de duas horas montando uma proposta.",
      fale: "Projetos assim ficam entre R$ 800 e R$ 1.500 por mês. Isso cabe no que você imaginava?",
      evite: "Deixar o preço como surpresa para o último minuto.",
      cena: "A dor ficou clara e a pessoa pediu uma proposta. O que falta perguntar?",
      certa: {
        texto: "Você já pensou em quanto pode investir nisso? Costuma ficar entre tanto e tanto.",
        porque: "Vocês descobrem juntos se cabe, e a proposta já nasce do tamanho certo.",
      },
      erradas: [
        {
          texto: "Perfeito, te mando a proposta completa até amanhã.",
          porque: "Pode ser um trabalho enorme para alguém que não tem como pagar.",
        },
        {
          texto: "Qual é o seu limite? Assim eu já faço no valor máximo.",
          porque: "Mostra que você quer o máximo dela, e não o melhor para ela.",
        },
      ],
    },
    {
      id: "vendas-sandler-decisao",
      letra: "5",
      etapa: "Impacto",
      nome: "Decisão",
      ideia: "Descubra quem decide, como e quando.",
      explicacao:
        "Antes de apresentar, entenda o caminho da decisão: quem participa, o que cada um olha e até quando querem resolver.\n\nSe outra pessoa decide junto, convide para a próxima conversa. É mais justo com ela do que mandar um recado por alguém.",
      fale: "Quando vocês contrataram alguém da última vez, como foi a decisão? Quem mais participou?",
      evite: "Perguntar “é você quem decide?”. A pessoa diz que sim por educação.",
      cena: "No meio da conversa, a pessoa fala “a gente” várias vezes. O que perguntar?",
      certa: {
        texto: "Quem mais costuma olhar uma decisão dessas com você? Vale chamar para a próxima?",
        porque: "Descobre quem é o “a gente” e traz essa pessoa para perto, com respeito.",
      },
      erradas: [
        {
          texto: "Nada. Se tiver sócio, ela avisa na hora de fechar.",
          porque: "Você vai descobrir no pior momento, com a proposta já na mesa.",
        },
        {
          texto: "Você consegue decidir isso sem precisar falar com ninguém, certo?",
          porque: "Empurra a pessoa a passar por cima de quem decide com ela.",
        },
      ],
    },
    {
      id: "vendas-sandler-solucao",
      letra: "6",
      etapa: "Solução",
      nome: "Apresentação",
      ideia: "Mostre só o que resolve a dor que ela contou.",
      explicacao:
        "Agora você sabe a dor, o dinheiro e quem decide. A apresentação fica curta: comece pelo que mais pesa para a pessoa e pare para conferir a cada parte.\n\nO que não tem ligação com a dor fica de fora, mesmo que você ache o máximo.",
      fale: "Você disse que o pior são as faltas, então começo por aí. Isso resolveria?",
      evite: "Passar todos os slides porque estão prontos.",
      cena: "A sua apresentação tem 30 slides, e a dor da pessoa está em 4 deles. O que fazer?",
      certa: {
        texto: "Mostrar os 4 e perguntar, em cada um, se aquilo resolve o que ela contou.",
        porque: "Ela enxerga o próprio caso e vai decidindo enquanto você mostra.",
      },
      erradas: [
        {
          texto: "Passar os 30 bem rápido, para ela ver tudo o que vocês fazem.",
          porque: "O que importa se perde no meio, e o tempo acaba.",
        },
        {
          texto: "Mandar o arquivo depois e só contar por cima agora.",
          porque: "Sozinha, ela não vai saber quais slides falam do caso dela.",
        },
      ],
    },
    {
      id: "vendas-sandler-depois-do-sim",
      letra: "7",
      etapa: "Fechamento",
      nome: "Depois do sim",
      ideia: "Confirme a decisão antes que a dúvida chegue.",
      explicacao:
        "Depois do sim, pergunte se ficou algo que possa fazer a pessoa voltar atrás. É melhor ouvir agora, com você ali, do que por mensagem no dia seguinte.\n\nCombine o que acontece nas próximas horas e o que fazer se a empresa que ela usa hoje oferecer um desconto para ela ficar.",
      fale: "Antes de a gente começar: tem alguma coisa que, amanhã, poderia te fazer repensar?",
      evite: "Sair correndo depois do sim, com medo de ela mudar de ideia.",
      cena: "A pessoa disse sim, mas precisa cancelar com a empresa atual. O que conversar?",
      certa: {
        texto: "E se eles te oferecerem um desconto para ficar, o que você acha que vai fazer?",
        porque: "Ela pensa nisso agora, com calma, e lembra por que decidiu mudar.",
      },
      erradas: [
        {
          texto: "Ótimo! Então cancela lá e me avisa quando estiver tudo certo.",
          porque: "Deixa a pessoa sozinha na conversa mais difícil da troca.",
        },
        {
          texto: "Não atende a ligação deles, que vão tentar te enrolar.",
          porque: "Pede para ela fugir e fala mal dos outros. Passa insegurança.",
        },
      ],
    },
  ],
};

export const CHALLENGER: Metodo = {
  id: "challenger",
  nome: "Challenger",
  autor: "Matthew Dixon e Brent Adamson",
  resumo:
    "A Venda Desafiadora: ensine algo que a pessoa ainda não viu sobre o próprio negócio e conduza a decisão.",
  quando: "Use quando você conhece bem o mercado da pessoa e ela acha que já sabe do que precisa.",
  licoes: [
    {
      id: "vendas-challenger-ensinar",
      letra: "1",
      etapa: "Impacto",
      nome: "Ensine",
      ideia: "Traga uma visão nova sobre o negócio dela.",
      explicacao:
        "Vem de “teach”. Em vez de perguntar “o que te tira o sono?”, você mostra um problema ou uma chance que ela ainda não percebeu, com um exemplo ou um dado verdadeiro.\n\nA ideia precisa levar até o que só você faz bem. Se qualquer concorrente resolve, você deu a aula e o outro vendeu.",
      fale: "Quase todo mundo da sua área investe para atrair gente nova. O que vejo é que metade do dinheiro se perde na demora para responder.",
      evite: "Citar um número que você não consegue provar.",
      cena: "A pessoa pede mais anúncios. Você viu que ela demora um dia para responder as mensagens. O que dizer?",
      certa: {
        texto:
          "Antes de trazer mais gente: quem chama hoje espera um dia. Posso te mostrar o que isso custa?",
        porque: "Mostra algo que ela não tinha visto, com um fato do próprio negócio.",
      },
      erradas: [
        {
          texto: "Perfeito, anúncio é com a gente mesmo. Quanto você quer investir?",
          porque: "Você atendeu o pedido e deixou o dinheiro dela ir pelo ralo.",
        },
        {
          texto: "O seu problema não é anúncio. O seu atendimento é que está péssimo.",
          porque: "Pode ser verdade, mas do jeito que foi dito ela para de ouvir.",
        },
      ],
    },
    {
      id: "vendas-challenger-adaptar",
      letra: "2",
      etapa: "Solução",
      nome: "Adapte",
      ideia: "A mesma ideia, contada do jeito de quem está ouvindo.",
      explicacao:
        "Vem de “tailor”. Quem cuida do dinheiro quer saber do caixa. Quem atende quer saber do dia a dia. Quem é dono quer saber do futuro.\n\nAntes da reunião, pense no que aquela pessoa precisa entregar e no que ela teme. Comece por aí e use os números dela.",
      fale: "Para você, que cuida do financeiro, a parte que interessa é esta: o custo por cliente cai porque menos gente desiste no caminho.",
      evite: "Fazer a mesma apresentação para o dono e para quem atende.",
      cena: "Na segunda reunião entra a pessoa que atende no balcão, preocupada em ter mais trabalho. Como apresentar?",
      certa: {
        texto:
          "Mostrar quais tarefas saem da mão dela e como fica um dia normal depois da mudança.",
        porque: "Fala do que ela teme. Quem vai usar todo dia pode ajudar ou travar a venda.",
      },
      erradas: [
        {
          texto: "Repetir a parte do crescimento, que convenceu o dono na primeira reunião.",
          porque: "Para ela, crescer parece mais trabalho. É justamente o medo que ela tem.",
        },
        {
          texto: "Seguir falando só com o dono, porque é ele quem paga.",
          porque: "Ela percebe, e depois vai contar para o dono por que não vai funcionar.",
        },
      ],
    },
    {
      id: "vendas-challenger-conduzir",
      letra: "3",
      etapa: "Fechamento",
      nome: "Conduza",
      ideia: "Seja firme com a conversa e gentil com a pessoa.",
      explicacao:
        "Vem de “take control”. Conduzir é falar de dinheiro sem rodeio, segurar o preço quando ele é justo e propor o próximo passo em vez de esperar.\n\nQuando a pessoa pedir desconto, volte ao valor e, se for mudar o preço, mude também o que entra. Firmeza tem limite: se for um não de verdade, respeite.",
      fale: "Consigo chegar nesse valor tirando a parte dos relatórios. Ou mantemos completo, no preço que te passei. Qual faz mais sentido?",
      evite: "Confundir firmeza com insistência, ou baixar o preço no primeiro pedido.",
      cena: "A pessoa gostou e pede 20% de desconto “para fechar”. O que responder?",
      certa: {
        texto:
          "Entendo. Para baixar o valor, preciso tirar uma parte. O que é menos importante para você agora?",
        porque: "Mantém o seu preço justo e deixa a escolha com ela.",
      },
      erradas: [
        {
          texto: "Fechado! Vinte por cento, mas só porque é você.",
          porque: "Ela fica pensando quanto mais daria para tirar, e o seu preço perde a força.",
        },
        {
          texto: "Não damos desconto. É pegar ou largar.",
          porque: "É firme com a pessoa, e não com a conversa. Fecha a porta à toa.",
        },
      ],
    },
  ],
};
