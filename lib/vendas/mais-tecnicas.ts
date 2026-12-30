/**
 * Mais técnicas (Vendas › Técnicas), escritas a partir das anotações da agência. Mesmo formato e mesmas regras de
 * `tecnicas.ts`, que junta as duas listas. O `id` vai para o banco: não se troca.
 */
import type { Tecnica } from "./tecnicas";

export const MAIS_TECNICAS: readonly Tecnica[] = [
  // ── abrir ──
  {
    id: "vendas-tecnica-serve-para-os-dois",
    momento: "abrir",
    nome: "Ver se serve para os dois lados",
    ideia: "Diga logo no começo que você também vai avaliar se pode ajudar.",
    quando: "Na abertura, quando você tem critérios de verdade para aceitar um cliente.",
    naoUse: "Se você aceita todo mundo. Inventar uma seleção para valorizar a oferta é mentira.",
    explicacao:
      "Quem chega numa reunião de venda espera ser empurrado. Quando você diz que a conversa serve para descobrir se faz sentido para os dois, a pessoa relaxa e conta mais.\n\nTenha os critérios prontos: tamanho do negócio, tipo de serviço, quem decide. Conte quais são e use de verdade. Se não servir, diga isso e indique outro caminho.",
    fale: "Hoje eu quero entender se consigo mesmo te ajudar. Funciona bem para quem já atende todo dia e quer crescer. Se não for o seu caso, eu te digo. Tudo bem?",
    evite: "Usar o critério como ameaça: “nem todo mundo consegue entrar”.",
    cena: "A reunião começou. Você só atende negócios que já têm clientes, e não sabe se é o caso. O que dizer?",
    certa: {
      texto:
        "Funciona melhor para quem já tem clientes. Vou te fazer umas perguntas e te digo se serve. Pode ser?",
      porque: "O critério é claro e verdadeiro, e a pessoa entende por que você vai perguntar.",
    },
    erradas: [
      {
        texto: "Já adianto que quase ninguém é aprovado aqui. Vamos ver se você consegue.",
        porque: "Parece teatro. A pessoa se defende ou perde a vontade de ser sincera.",
      },
      {
        texto: "Pode ficar tranquilo, a gente atende qualquer tipo de negócio, sem exceção.",
        porque: "Você prometeu ajudar antes de saber se consegue.",
      },
    ],
  },
  {
    id: "vendas-tecnica-por-que-agora",
    momento: "abrir",
    nome: "“Por que agora?”",
    ideia: "Descubra o que aconteceu para a pessoa marcar a conversa.",
    quando: "Na primeira pergunta de verdade, depois do combinado do começo.",
    naoUse: "Se foi você quem procurou a pessoa. Ela pode não ter um motivo ainda.",
    explicacao:
      "Ninguém marca uma reunião do nada. Quase sempre alguma coisa aconteceu nos últimos dias: um mês ruim, uma pessoa que saiu, uma conta que apertou.\n\nPergunte o que mudou. A resposta mostra a pressa real e tira a conversa do “só estou pesquisando”. Se a pessoa veio de um vídeo ou de uma aula, pergunte também o que mais chamou a atenção dela ali.",
    fale: "O que aconteceu nos últimos dias que fez você querer resolver isso agora, e não três meses atrás?",
    evite: "Aceitar “só estou pesquisando” e seguir para a apresentação.",
    cena: "A pessoa diz: “ah, estou só dando uma olhada nas opções”. O que perguntar?",
    certa: {
      texto: "Claro! E o que mudou aí para você começar a olhar isso justamente agora?",
      porque: "Respeita o momento dela e descobre o que está por trás da busca.",
    },
    erradas: [
      {
        texto: "Perfeito. Então deixa eu te mostrar todas as opções que a gente tem.",
        porque: "Você vai apresentar sem saber o que ela procura nem por quê.",
      },
      {
        texto: "Entendi. Quando estiver mais decidido, me chama de novo, combinado?",
        porque: "Você encerrou por causa de uma frase que quase todo mundo diz no começo.",
      },
    ],
  },
  // ── descobrir ──
  {
    id: "vendas-tecnica-palavra-em-numero",
    momento: "descobrir",
    nome: "Trocar a palavra vaga por um número",
    ideia: "“Pouco”, “muito” e “ruim” viram quantidade.",
    quando: "Quando a pessoa descreve o negócio só com adjetivos.",
    naoUse:
      "Em sequência, como um formulário. Explique por que você quer saber e pergunte aos poucos.",
    explicacao:
      "“Está fraco” quer dizer uma coisa para você e outra para a pessoa. Peça o número: quantos clientes por mês, quanto cada um paga, quantos orçamentos viram venda.\n\nNúmero aproximado serve. Anote com as palavras dela, porque é dele que você vai partir na hora de falar da meta e do preço.",
    fale: "Quando você diz que está fraco, são quantos clientes novos por mês, mais ou menos?",
    evite: "Chutar o número no lugar da pessoa e seguir como se fosse certo.",
    cena: "A pessoa diz: “a gente até vende bem, mas a margem é ruim”. Qual a melhor pergunta?",
    certa: {
      texto: "De cada R$ 1.000 que entram, quanto sobra hoje, mais ou menos?",
      porque: "Transforma “ruim” em um valor simples, que a pessoa consegue responder na hora.",
    },
    erradas: [
      {
        texto: "Entendo, margem é um problema para todo mundo. E o marketing, como está?",
        porque: "Você passou por cima do ponto que ela disse que incomoda.",
      },
      {
        texto: "Me manda o seu balanço dos últimos doze meses para eu analisar.",
        porque: "É trabalho demais para uma primeira conversa, e a pessoa trava.",
      },
    ],
  },
  {
    id: "vendas-tecnica-hoje-e-meta",
    momento: "descobrir",
    nome: "A distância entre hoje e a meta",
    ideia: "Coloque os dois números lado a lado.",
    quando: "Depois de saber como está hoje, antes de falar de solução.",
    naoUse: "Se a pessoa ainda não falou uma meta dela. Ajude a definir antes de comparar.",
    explicacao:
      "Pergunte onde ela quer estar daqui a um ano, com número. Depois pergunte por que esse número, e não a metade: a resposta mostra o que ela quer de verdade.\n\nEntão diga em voz alta: “hoje é tanto, a meta é tanto, faltam tanto”. E pergunte o que falta para cobrir essa distância. Quem responde é ela.",
    fale: "Hoje são R$ 40 mil por mês, e a meta é R$ 70 mil. Faltam R$ 30 mil. O que você acha que está faltando para chegar lá?",
    evite: "Dizer que ela está “perdendo” esse dinheiro. É uma meta, e não um prejuízo.",
    cena: "A pessoa atende 20 clientes por mês e quer chegar a 35. O que dizer agora?",
    certa: {
      texto: "Então faltam 15 por mês. O que te impede de chegar neles hoje?",
      porque: "Mostra o tamanho do caminho e deixa a pessoa dizer o que trava.",
    },
    erradas: [
      {
        texto: "Trinta e cinco é fácil, a gente chega nisso em dois meses.",
        porque: "Você prometeu prazo sem saber o que está travando.",
      },
      {
        texto: "Boa meta! Agora deixa eu te contar como funciona o nosso serviço.",
        porque: "O número ficou solto, e você foi falar de você.",
      },
    ],
  },
  {
    id: "vendas-tecnica-ja-tentou",
    momento: "descobrir",
    nome: "O que você já tentou?",
    ideia: "Conheça as tentativas antes de propor a sua.",
    quando: "Depois de entender o problema, com quem já tentou resolver de outro jeito.",
    naoUse: "Para mostrar que as escolhas da pessoa foram ruins. Ela se fecha.",
    explicacao:
      "Pergunte o que já foi feito, quanto tempo durou e por que parou. Assim você não oferece o mesmo remédio que já falhou e descobre o medo que vai aparecer na hora do preço.\n\nGuarde o motivo. Na apresentação, mostre o que é diferente justamente naquele ponto.",
    fale: "Imagino que você não tenha ficado parado. O que você já fez para resolver isso, e o que aconteceu?",
    evite: "Aproveitar para falar mal de quem atendeu a pessoa antes.",
    cena: "A pessoa conta que tentou fazer anúncio por conta própria e parou depois de um mês. O que perguntar?",
    certa: {
      texto: "O que você esperava ver nesse mês, e o que te fez parar?",
      porque: "Descobre a expectativa e o motivo, que você vai precisar tratar na proposta.",
    },
    erradas: [
      {
        texto: "Um mês é muito pouco mesmo. Quem não entende sempre desiste cedo.",
        porque: "Culpa a pessoa. Ela para de contar o que deu errado.",
      },
      {
        texto: "Com a gente vai ser diferente. Quer que eu te mostre os planos?",
        porque: "Você ainda não sabe o que deu errado, e já prometeu que não se repete.",
      },
    ],
  },
  {
    id: "vendas-tecnica-fora-do-trabalho",
    momento: "descobrir",
    nome: "O que muda fora do trabalho",
    ideia: "Pergunte o que resolver isso mudaria na rotina da pessoa.",
    quando: "Com quem decide, depois que vocês já se entenderam sobre o problema.",
    naoUse: "Se a pessoa for reservada ou estiver abalada. E nunca use a família para pressionar.",
    explicacao:
      "Por trás do número quase sempre existe uma vida: o domingo trabalhando, a viagem adiada, o sono ruim. É isso que faz a pessoa querer mudar.\n\nFaça uma pergunta aberta e deixe que ela escolha até onde vai. Se contar algo, agradeça e não insista. Mais tarde, lembre o que ela quer ganhar, e não o que dói.",
    fale: "Resolvendo isso, o que muda na sua rotina?",
    evite: "Forçar a emoção: “imagina o que a sua família está passando”.",
    cena: "A pessoa comenta que faz a parte financeira de madrugada. Qual a melhor pergunta?",
    certa: {
      texto: "Puxado. Se isso saísse da sua madrugada, o que você faria com esse tempo?",
      porque: "Acolhe e deixa a pessoa imaginar o que ela ganha.",
    },
    erradas: [
      {
        texto: "Isso acaba com qualquer casamento. Você precisa resolver logo.",
        porque: "Entra na vida dela sem convite e usa isso para apressar.",
      },
      {
        texto: "Faz parte, todo dono de negócio passa por isso no começo.",
        porque: "Diminui o que ela acabou de confiar a você.",
      },
    ],
  },
  // ── apresentar ──
  {
    id: "vendas-tecnica-resumo-e-licenca",
    momento: "apresentar",
    nome: "Resumir e pedir licença",
    ideia: "Confirme o que ouviu antes de mostrar o seu caminho.",
    quando: "Quando as perguntas acabaram e você vai começar a apresentar.",
    naoUse: "Se ainda falta saber algo importante. Pergunte primeiro.",
    explicacao:
      "Junte tudo em quatro partes: onde a pessoa está, aonde quer chegar, o que trava e quanto custa deixar como está. Use as palavras e os números dela.\n\nPergunte se o resumo está certo e espere. Só depois peça licença para mostrar a solução. Quem ouviu o próprio caso bem contado presta atenção no que vem.",
    fale: "Hoje são 20 clientes por mês, você quer 35, e o que trava é a demora para responder. Entendi direito? Então posso te mostrar como a gente resolveria?",
    evite: "Incluir no resumo um problema que a pessoa não falou.",
    cena: "Você já entendeu o caso e está com os slides prontos. Qual é o próximo passo?",
    certa: {
      texto:
        "Contar o caso dela em poucas frases, perguntar se é isso e pedir para mostrar o caminho.",
      porque: "Ela confirma o problema antes de ver a solução, e a apresentação faz sentido.",
    },
    erradas: [
      {
        texto: "Abrir os slides e começar pela história da empresa.",
        porque: "Ela acabou de contar o caso dela, e você mudou de assunto.",
      },
      {
        texto: "Dizer que já entendeu tudo e ir direto para o preço.",
        porque: "Sem o resumo e o caminho, o preço chega sozinho.",
      },
    ],
  },
  {
    id: "vendas-tecnica-tres-partes",
    momento: "apresentar",
    nome: "O caminho em três partes",
    ideia: "Mostre três passos, cada um ligado ao que a pessoa contou.",
    quando: "Na hora de explicar a solução.",
    naoUse: "Se a pessoa pediu um detalhe técnico. Responda, e depois volte às três partes.",
    explicacao:
      "Lista longa cansa, e ninguém lembra de doze itens. Junte tudo em três partes com nome simples. Por exemplo: trazer as pessoas certas, transformar em venda e fazer o cliente voltar.\n\nEm cada uma, diga o que muda para ela, e não a tarefa que você vai fazer. Mostre por que uma depende da outra: trazer mais gente sem responder rápido só aumenta a perda.",
    fale: "São três partes. Primeiro, chegam as pessoas certas. Depois, ninguém fica sem resposta. Por fim, quem já comprou volta. Uma sustenta a outra.",
    evite: "Explicar ferramentas, configurações e relatórios que ninguém perguntou.",
    cena: "Seu serviço tem 14 entregas. A pessoa contou que perde vendas porque demora a responder. Como apresentar?",
    certa: {
      texto: "Em três partes, começando pela que resolve a demora, que é o que ela contou.",
      porque: "Fica fácil de lembrar e começa pelo que mais importa para ela.",
    },
    erradas: [
      {
        texto: "Passando pelas 14, uma por uma, para mostrar que vale o preço.",
        porque: "Na quinta ela já se perdeu, e o que importava ficou no meio.",
      },
      {
        texto: "Dizendo que é um serviço completo e que os detalhes vão no contrato.",
        porque: "“Completo” não diz nada. Ela fica sem saber o que muda.",
      },
    ],
  },
  {
    id: "vendas-tecnica-dois-caminhos",
    momento: "apresentar",
    nome: "O caminho de sempre e o outro",
    ideia: "Compare o jeito que já não funcionou com o que você propõe.",
    quando: "Quando a pessoa pensa em continuar tentando do mesmo jeito.",
    naoUse: "Para atacar um concorrente. Compare jeitos de fazer, nunca pessoas ou empresas.",
    explicacao:
      "Mostre dois caminhos. O primeiro é o que ela contou que já tentou, e por que parou. O segundo é o seu, com a diferença que resolve aquele ponto.\n\nSeja justo: diga o que o caminho antigo tem de bom e quando ele basta. Se fazer por conta própria serve para o caso dela, fale isso.",
    fale: "Um caminho é continuar postando quando sobra tempo. É de graça, mas para toda vez que a semana aperta. O outro é ter alguém cuidando disso toda semana.",
    evite: "Pintar o outro caminho como um desastre, para o seu parecer o único.",
    cena: "A pessoa diz: “acho que consigo fazer isso por conta própria”. Ela já parou duas vezes. O que responder?",
    certa: {
      texto: "Dá para fazer, sim. O que faria a terceira vez ser diferente das duas que pararam?",
      porque: "Respeita a opção e faz a pessoa olhar para o que já aconteceu.",
    },
    erradas: [
      {
        texto: "Por conta própria você nunca vai conseguir. Isso é trabalho de especialista.",
        porque: "Ofende e exagera. Ela vai querer provar que você está errado.",
      },
      {
        texto: "Então tá bom! Se não der certo, a gente conversa de novo.",
        porque: "Você sabia das duas tentativas e não ajudou a pessoa a pensar.",
      },
    ],
  },
  // ── preço ──
  {
    id: "vendas-tecnica-menu",
    momento: "preco",
    nome: "O menu para quem já é cliente",
    ideia: "Tire o que a pessoa não precisa e recomende o que serve.",
    quando: "Ao oferecer algo a mais, ou renovar, com quem já compra de você.",
    naoUse: "Se você não conhece bem o caso. A recomendação precisa ter um motivo de verdade.",
    explicacao:
      "São quatro passos. Primeiro, diga qual opção ela não precisa, e por quê. Depois, recomende uma, ligando a um fato do caso dela.\n\nEm seguida, pergunte a frequência ou a data, em vez de “quer ou não quer?”. Por fim, facilite o pagamento: ofereça usar a forma que ela já usa, sempre com o sim dela antes de cobrar.",
    fale: "O plano maior você não precisa agora. Pelo movimento do verão, eu faria a manutenção a cada dois meses. Prefere começar em janeiro ou em fevereiro?",
    evite: "Dizer que não precisa do caro só para parecer honesto, e depois empurrar outro item.",
    cena: "Um cliente antigo vai renovar. O plano completo tem coisas que ele nunca usou. Como oferecer?",
    certa: {
      texto: "O completo não compensa para você. Eu iria no médio, porque você só usa duas partes.",
      porque: "Mostra que você conhece o caso e abre mão do mais caro com um motivo real.",
    },
    erradas: [
      {
        texto: "Vou renovar no completo, igual ao ano passado. Pode deixar que já cobro no cartão.",
        porque: "Cobrar sem o sim quebra a confiança, e ele paga pelo que não usa.",
      },
      {
        texto: "Temos três planos. Qual deles você quer?",
        porque: "Você conhece o caso e devolveu a escolha sem ajudar.",
      },
    ],
  },
  // ── dúvida ──
  {
    id: "vendas-tecnica-duvida-vira-motivo",
    momento: "objecao",
    nome: "A dúvida vira o motivo",
    ideia: "Mostre quando o que impede é justamente o que precisa ser resolvido.",
    quando:
      "Quando a pessoa adia por causa do próprio problema: falta de tempo, bagunça, pouca venda.",
    naoUse: "Se o motivo for sério e passageiro, como doença ou luto. Aí o certo é esperar.",
    explicacao:
      "Comece concordando. Depois pergunte se aquilo vai mudar sozinho. Quem espera a vida acalmar para começar costuma parar na primeira semana agitada.\n\nSó use se a sua solução realmente alivia aquele ponto, e diga com honestidade quanto trabalho ela pede no começo.",
    fale: "Faz sentido, a sua semana está cheia. Você acha que daqui a três meses vai estar mais calma, ou é isso que a gente precisa resolver?",
    evite: "Responder depressa, sem reconhecer que a pessoa está mesmo sem tempo.",
    cena: "A pessoa diz: “agora estou sem tempo até para respirar”. Seu serviço tira horas dela, mas pede duas reuniões no início. O que dizer?",
    certa: {
      texto:
        "Imagino. São duas reuniões no começo, e depois isso sai da sua mão. Três meses à frente melhora sozinho?",
      porque: "Reconhece, conta o esforço de verdade e faz a pessoa pensar no depois.",
    },
    erradas: [
      {
        texto: "Todo mundo tem as mesmas 24 horas. É questão de prioridade.",
        porque: "É bronca. A pessoa se sente julgada e quer desligar.",
      },
      {
        texto: "Relaxa, você não vai precisar fazer absolutamente nada.",
        porque: "Não é verdade, e ela descobre na primeira semana.",
      },
    ],
  },
  {
    id: "vendas-tecnica-dinheiro-ou-certeza",
    momento: "objecao",
    nome: "Falta dinheiro ou falta certeza?",
    ideia: "Separe quem não pode pagar de quem ainda não acredita.",
    quando: "Quando a pessoa diz que não tem o dinheiro agora.",
    naoUse: "Se ela já explicou que o caixa está apertado. Acredite e respeite.",
    explicacao:
      "“Não tenho esse dinheiro” pode ser caixa ou pode ser medo de gastar e não ver resultado. Pergunte qual dos dois, com gentileza.\n\nSe for medo, volte ao que não ficou claro. Se for caixa, veja uma opção menor ou uma data melhor. Nunca sugira que a pessoa se endivide para comprar.",
    fale: "Obrigado por falar. É o valor que não cabe agora, ou ficou alguma dúvida se vai dar resultado? São conversas diferentes.",
    evite: "Dizer que “quem quer dá um jeito”.",
    cena: "A pessoa responde: “na verdade, tenho medo de pagar e não funcionar”. E agora?",
    certa: {
      texto:
        "Que bom que falou. O que você precisaria ver nos primeiros meses para saber que funciona?",
      porque: "Trata a dúvida verdadeira e define um sinal que os dois podem acompanhar.",
    },
    erradas: [
      {
        texto: "Então eu parcelo em mais vezes para ficar mais leve. Fechado?",
        porque: "Ela disse que o problema é medo, e você respondeu com parcela.",
      },
      {
        texto: "Pode confiar, nunca deu errado com ninguém.",
        porque: "Promessa grande aumenta o medo de quem já está com o pé atrás.",
      },
    ],
  },
  {
    id: "vendas-tecnica-ja-decidiu",
    momento: "objecao",
    nome: "“E para você, faz sentido?”",
    ideia: "Descubra se a dúvida é da pessoa ou de quem ela vai consultar.",
    quando: "Quando ela precisa falar com o sócio ou com alguém da família.",
    naoUse: "Para conseguir um sim escondido. A outra pessoa precisa saber antes de fechar.",
    explicacao:
      "Concorde: decisão importante se toma junto. Depois pergunte se, para ela, faz sentido. Se a resposta for “mais ou menos”, a dúvida é dela, e vocês podem falar agora.\n\nSe for sim, ajude na conversa: proponha quinze minutos com os dois, ou mande um resumo com os números e as dúvidas mais prováveis. Contar uma hora de reunião em cinco minutos é difícil.",
    fale: "Claro, decidam juntos. E para você, já faz sentido ou ficou alguma dúvida? Se quiser, marco quinze minutos com vocês dois.",
    evite: "Pedir para fechar agora e contar depois.",
    cena: "A pessoa disse que gostou, mas quer falar com a esposa. O que propor?",
    certa: {
      texto:
        "Ótimo. O que você acha que ela vai perguntar? Posso falar com vocês dois amanhã cedo.",
      porque: "Inclui quem decide junto e prepara a conversa.",
    },
    erradas: [
      {
        texto: "Fecha hoje para garantir, e se ela não gostar a gente cancela.",
        porque: "Cria um problema em casa e um cancelamento para você.",
      },
      {
        texto: "Ela está feliz com o jeito que as coisas estão hoje?",
        porque: "Usa o casamento para pressionar. A pessoa se sente mal, e a conversa azeda.",
      },
    ],
  },
  {
    id: "vendas-tecnica-duas-possibilidades",
    momento: "objecao",
    nome: "Uma de duas coisas",
    ideia: "Dê nome às duas saídas do “vou pensar” e deixe a pessoa escolher.",
    quando: "Quando ouvir “vou pensar” ou “te respondo semana que vem”.",
    naoUse: "Se ela já disse no que vai pensar e quando responde. Marque a data.",
    explicacao:
      "Normalmente quem vai pensar está em uma de duas situações: percebeu que não é para ela e não quer ser indelicada, ou quer fazer e ficou uma dúvida.\n\nDiga as duas com leveza e mostre que qualquer uma está bem. Fica fácil dizer a verdade, e você para de mandar mensagem para quem já decidiu que não.",
    fale: "Sem problema. Só me ajuda a entender: você sentiu que não é para você, ou gostou e ficou uma dúvida? Qualquer resposta está ótima.",
    evite: "Perguntar em tom de cobrança, como se ela estivesse mentindo.",
    cena: "A pessoa responde: “gostei, mas ficou uma dúvida”. O que fazer?",
    certa: {
      texto: "Que bom que falou. Qual é a dúvida?",
      porque: "Curto e direto. Ela abriu a porta, e agora é só ouvir.",
    },
    erradas: [
      {
        texto: "Se gostou, então vamos fechar, e a gente resolve a dúvida no caminho.",
        porque: "A dúvida não ouvida volta como arrependimento.",
      },
      {
        texto: "Imagino que seja o preço. Consigo melhorar um pouco para você.",
        porque: "Você adivinhou e deu desconto. Pode nem ser isso.",
      },
    ],
  },
  {
    id: "vendas-tecnica-mesmo-preco",
    momento: "objecao",
    nome: "“E se o preço fosse igual?”",
    ideia: "Descubra qual a pessoa escolheria sem o preço na frente.",
    quando: "Quando ela compara com outro mais barato ou pede para cobrir o preço.",
    naoUse: "Se você não sabe o que tem de diferente. A pergunta pode mostrar que é igual mesmo.",
    explicacao:
      "Concorde que comparar é justo. Depois pergunte: se os dois custassem a mesma coisa, qual você escolheria, e por quê?\n\nSe for o seu, a própria pessoa lista o que vale a diferença, e é disso que o preço é feito. Se for o outro, você descobre o que falta, sem ter dado desconto à toa.",
    fale: "É justo comparar. Se os dois custassem a mesma coisa, qual você escolheria? E por quê?",
    evite: "Baixar o preço na hora, antes de saber o que ela valoriza.",
    cena: "A pessoa responde: “aí eu ficava com vocês, porque têm acompanhamento”. O que dizer?",
    certa: {
      texto: "É esse acompanhamento que faz a diferença de valor. Quanto ele pesa para você?",
      porque: "Liga o preço ao que ela mesma disse que valoriza, e continua perguntando.",
    },
    erradas: [
      {
        texto: "Então fechado, eu cubro o preço deles e você fica com a gente.",
        porque: "Ela disse que o seu vale mais, e você cobrou menos.",
      },
      {
        texto: "Viu? Eu sabia. O deles é barato porque é ruim.",
        porque: "Falar mal estraga o ponto que você tinha acabado de ganhar.",
      },
    ],
  },
  {
    id: "vendas-tecnica-porta-de-saida",
    momento: "objecao",
    nome: "Mostrar a porta de saída",
    ideia: "Explique o que acontece se a pessoa quiser parar.",
    quando: "Quando o medo é ficar presa a uma escolha errada.",
    naoUse: "Se a regra não está no contrato. Prometer saída fácil e dificultar depois é pior.",
    explicacao:
      "Decidir fica mais leve quando se sabe como voltar atrás. Conte a regra de cancelamento com clareza: o prazo de aviso, se há multa, o que fica com a pessoa.\n\nInclua a parte que não agrada. Mostre onde está escrito. Depois combine um momento para os dois avaliarem juntos se vale continuar.",
    fale: "Se não fizer sentido, você avisa com 30 dias e encerramos, sem multa. Está na página dois. Em 60 dias a gente senta e avalia, combinado?",
    evite: "Responder “fica tranquilo, isso a gente vê depois”.",
    cena: "A pessoa pergunta: “e se eu quiser sair no meio?”. O contrato tem uma multa pequena. O que dizer?",
    certa: {
      texto:
        "Pode sair, avisando 30 dias antes. Tem uma multa de um mês. Te mostro onde está escrito.",
      porque: "Conta tudo, inclusive a multa. A confiança vem daí.",
    },
    erradas: [
      {
        texto: "Isso quase nunca acontece. Todo mundo fica muito satisfeito.",
        porque: "Não respondeu, e agora parece que tem algo escondido.",
      },
      {
        texto: "Pode sair quando quiser, sem problema nenhum.",
        porque: "Não é o que diz o contrato. Vira briga na hora de sair.",
      },
    ],
  },
  // ── fechar ──
  {
    id: "vendas-tecnica-depois-do-sim",
    momento: "fechar",
    nome: "O que acontece depois do sim",
    ideia: "Conte os próximos dias e avise que a dúvida pode bater.",
    quando: "Logo depois do sim, antes de encerrar a conversa.",
    naoUse: "Para continuar vendendo. Quem já decidiu quer saber só do próximo passo.",
    explicacao:
      "Depois de uma decisão grande é normal pensar “será que fiz certo?”. Diga isso com naturalidade e lembre o motivo que a própria pessoa contou.\n\nMostre o que acontece hoje, amanhã e na primeira semana. Entregue logo uma coisa pequena, antes do prazo. E passe o que ela contou para quem vai atender, para ela não repetir tudo.",
    fale: "Hoje você recebe o contrato, e na quinta fazemos o primeiro encontro. Se bater uma dúvida à noite, é normal: lembra dos pedidos que você queria parar de perder. E me chama.",
    evite: "Comemorar mais do que o cliente e sumir em seguida.",
    cena: "A pessoa disse sim numa sexta à tarde. O primeiro encontro é só na quarta. O que combinar?",
    certa: {
      texto:
        "Hoje te mando o contrato e uma lista curta. Segunda confirmo, e quarta às 10h começamos.",
      porque: "Cada dia tem um passo, e o fim de semana não fica em silêncio.",
    },
    erradas: [
      {
        texto: "Perfeito! Na quarta alguém da equipe te procura.",
        porque: "Cinco dias sem notícia é tempo de sobra para se arrepender.",
      },
      {
        texto: "Parabéns, melhor decisão da sua vida! Já quer ver o plano maior também?",
        porque: "Exagera na festa e tenta vender de novo antes de entregar.",
      },
    ],
  },
];
