/**
 * AS SITUAÇÕES (Vendas › Treino): um cliente, uma cena e três decisões seguidas. Cada escolha tem uma reação do
 * cliente e o porquê; a conversa continua sempre pelo melhor caminho. Texto escrito para o app, sem cliente real.
 * O `id` vai para o banco: não se troca. Funções PURAS.
 */
import { DECISAO_E_DEPOIS } from "./casos/decisao-e-depois";
import { NA_REUNIAO } from "./casos/na-reuniao";
import { PRIMEIRO_CONTATO } from "./casos/primeiro-contato";
import { embaralhar, sorteador, type Opcao, type Resultado } from "./treino";

interface Caminho {
  texto: string;
  porque: string;
  /** O que acontece depois; sem ela, a decisão é de método, e o cliente não reage. */
  reacao?: string;
}
export interface Momento {
  pergunta: string;
  certa: Caminho;
  erradas: readonly [Caminho, Caminho];
}
export interface Situacao {
  id: string;
  titulo: string;
  onde: "WhatsApp" | "Reunião" | "Ligação";
  cena: string;
  momentos: readonly [Momento, Momento, Momento];
  desfecho: string;
  /** A lição de Métodos para rever. */
  licao: string;
}

export const SITUACOES: readonly Situacao[] = [
  {
    id: "preco-e-sumiu",
    titulo: "Pediu o preço e sumiu",
    onde: "WhatsApp",
    cena: "Uma pessoa mandou “quanto custa?”. Você respondeu com o valor, e faz três dias que ela não fala nada.",
    momentos: [
      {
        pergunta: "Qual mensagem você manda?",
        certa: {
          texto:
            "Oi! Te passei o valor sem perguntar o que você precisa, falha minha. O que você quer resolver?",
          reacao: "“Imagina! É que a minha agenda anda vazia no meio da semana.”",
          porque: "Tira o peso do sumiço e abre a conversa sobre ela.",
        },
        erradas: [
          {
            texto: "Oi, tudo bem? Conseguiu ver o valor que te mandei?",
            reacao: "“Vi sim, obrigada.” E não falou mais.",
            porque: "Cobra uma resposta e deixa a conversa presa no preço.",
          },
          {
            texto: "Última chance! Só hoje consigo fazer com vinte por cento de desconto.",
            reacao: "Ela visualizou e não respondeu.",
            porque: "Baixa o valor sem saber se o problema era preço, e a pressa parece falsa.",
          },
        ],
      },
      {
        pergunta: "Ela contou o problema. E agora?",
        certa: {
          texto: "Entendi. Numa semana comum, quantos horários costumam ficar vagos?",
          reacao: "“Uns oito. Dá dó ver a equipe parada.”",
          porque: "Um fato simples, que logo vira um número.",
        },
        erradas: [
          {
            texto: "Perfeito, o nosso pacote resolve isso. Posso mandar o contrato?",
            reacao: "“Calma, ainda nem sei como funciona.”",
            porque: "Pulou etapas. Ela contou o problema há um minuto.",
          },
          {
            texto: "Vou te mandar uma apresentação com tudo o que a gente faz.",
            reacao: "“Tá, depois eu vejo.”",
            porque: "Uma conversa que estava andando virou um arquivo que ninguém abre.",
          },
        ],
      },
      {
        pergunta: "Como você leva a conversa para o próximo passo?",
        certa: {
          texto:
            "Oito por semana passa de trinta no mês. Amanhã às 10h ou às 15h, consegue quinze minutos para eu te mostrar como preencher?",
          reacao: "“Às 15h eu consigo.”",
          porque: "Mostra o tamanho do problema e propõe um passo pequeno, com dois horários.",
        },
        erradas: [
          {
            texto: "Quando quiser conversar melhor, é só me chamar por aqui.",
            reacao: "“Combinado!” E ela sumiu de novo.",
            porque: "Sem dia e hora, não existe próximo passo.",
          },
          {
            texto: "Então, como te falei, o valor é aquele. Vamos fechar?",
            reacao: "“Vou ver direitinho e te falo.”",
            porque: "Volta ao preço antes de mostrar como você resolve.",
          },
        ],
      },
    ],
    desfecho:
      "A conversa ficou marcada, e ela chega sabendo que são mais de trinta horários por mês.",
    licao: "vendas-closer-motivo",
  },
  {
    id: "indicacao-com-pressa",
    titulo: "Veio por indicação, com pressa e pé atrás",
    onde: "Reunião",
    cena: "Um amigo em comum indicou você. A pessoa quer resolver neste mês, mas já pagou por um serviço parecido e se arrependeu.",
    momentos: [
      {
        pergunta: "Qual método combina mais com esta conversa?",
        certa: {
          texto: "CLOSER: ela já sabe que tem um problema e quer decidir.",
          porque:
            "Ela procurou você e tem pressa. O que falta é entender o passado e mostrar o caminho.",
        },
        erradas: [
          {
            texto: "SPIN completo: muitas perguntas, para ela perceber que tem um problema.",
            porque: "Ela já percebeu, e até pagou para resolver. Começar do zero cansa.",
          },
          {
            texto: "Nenhum: veio por indicação, é só mandar o preço.",
            porque:
              "A indicação abre a porta, mas o medo de errar de novo continua lá, sem ninguém tocar nele.",
          },
        ],
      },
      {
        pergunta: "Ela diz: “da outra vez me prometeram muito”. O que você fala?",
        certa: {
          texto:
            "Obrigado por contar. O que foi prometido, e em que momento você viu que não ia vir?",
          reacao: "“Prometeram relatório toda semana. No segundo mês, ninguém mais respondia.”",
          porque: "Descobre o que faltou de verdade: não foi resultado, foi acompanhamento.",
        },
        erradas: [
          {
            texto: "Fica tranquila, com a gente isso não acontece.",
            reacao: "“Foi o que eles disseram também.”",
            porque: "É a mesma promessa que ela já ouviu.",
          },
          {
            texto: "Quem foi? Deixa eu adivinhar, já ouvi muita coisa ruim deles.",
            reacao: "Ela fica sem graça e muda de assunto.",
            porque: "Falar mal dos outros faz ela pensar no que você diria dela.",
          },
        ],
      },
      {
        pergunta: "O que oferecer para quem tem esse medo?",
        certa: {
          texto:
            "Toda sexta você recebe o que foi feito e o que vem depois. E fica combinado por escrito quem te responde, e em quanto tempo.",
          reacao: "“Isso já me deixa bem mais tranquila.”",
          porque: "Responde exatamente ao que falhou antes, com algo que ela pode conferir.",
        },
        erradas: [
          {
            texto: "Um desconto no primeiro mês, para você testar sem medo.",
            reacao: "“O problema não é o valor.”",
            porque: "O medo dela era ficar sem resposta, e desconto não muda isso.",
          },
          {
            texto: "Garantia total: se não der resultado, você não perde nada.",
            reacao: "“E o que conta como resultado?”",
            porque: "Promessa larga e mal explicada soa igual à que a decepcionou.",
          },
        ],
      },
    ],
    desfecho:
      "Ela fechou porque você tratou do medo certo, e agora o combinado precisa ser cumprido.",
    licao: "vendas-closer-passado",
  },
  {
    id: "esta-tudo-bem",
    titulo: "“Está tudo bem assim”",
    onde: "Ligação",
    cena: "Você ligou para uma empresa que combina com o seu serviço. O dono atende com educação e diz que está tudo bem assim.",
    momentos: [
      {
        pergunta: "Qual método combina mais com esta conversa?",
        certa: {
          texto: "SPIN: ele ainda não enxerga um problema.",
          porque: "As perguntas ajudam a pessoa a olhar para algo com que ela já se acostumou.",
        },
        erradas: [
          {
            texto: "CLOSER: perguntar por que ele procurou você e ir até a decisão.",
            porque: "Ele não procurou ninguém. A primeira pergunta do método não teria resposta.",
          },
          {
            texto: "Nenhum: agradecer e desligar.",
            porque:
              "Uma ou duas boas perguntas não incomodam. Se não houver mesmo problema, aí sim agradeça.",
          },
        ],
      },
      {
        pergunta: "Qual pergunta você faz?",
        certa: {
          texto:
            "Que bom! E quando chega mensagem depois que vocês fecham, como fica até o outro dia?",
          reacao: "“Aí espera, né? Tem gente que some.”",
          porque: "Aponta para um momento do dia dele, sem acusar nada.",
        },
        erradas: [
          {
            texto: "Mas você não quer vender mais?",
            reacao: "“Querer, todo mundo quer. Mas agora não.”",
            porque: "Só existe uma resposta possível, e ele percebe o truque.",
          },
          {
            texto: "Você sabia que a maioria das empresas perde cliente e nem percebe?",
            reacao: "“A minha não.”",
            porque: "Contraria o que ele acabou de dizer. Ele vai defender a empresa.",
          },
        ],
      },
      {
        pergunta: "Ele disse que “tem gente que some”. Como continuar?",
        certa: {
          texto: "Por semana, quantos você acha que somem? E quanto cada um costuma gastar?",
          reacao: "“Uns quatro… uns duzentos reais cada. Nunca tinha feito essa conta.”",
          porque: "Ele mesmo descobriu que são mais de três mil reais por mês.",
        },
        erradas: [
          {
            texto: "Então! O nosso sistema responde sozinho, vinte e quatro horas por dia.",
            reacao: "“Legal. Mas acho que não preciso.”",
            porque: "Ele ainda não sabe quanto isso custa, então a solução parece exagero.",
          },
          {
            texto: "Isso é grave. Você pode perder a empresa desse jeito.",
            reacao: "“Também não é para tanto.”",
            porque: "O exagero faz o problema parecer menor.",
          },
        ],
      },
    ],
    desfecho: "Ele pediu para ver como funcionaria. O interesse nasceu da conta que ele mesmo fez.",
    licao: "vendas-spin-implicacao",
  },
  {
    id: "decide-com-o-socio",
    titulo: "Precisa falar com o sócio",
    onde: "Reunião",
    cena: "A conversa foi ótima. Na hora de decidir, a pessoa diz que precisa falar com o sócio.",
    momentos: [
      {
        pergunta: "O que você responde?",
        certa: {
          texto:
            "Claro, é uma decisão dos dois. O que você acha que ele vai querer saber primeiro?",
          reacao: "“Com certeza, em quanto tempo isso se paga.”",
          porque: "Respeita a sociedade e descobre qual é a dúvida que falta responder.",
        },
        erradas: [
          {
            texto: "Mas você não tem autonomia para decidir isso?",
            reacao: "Ela fecha a cara. “Lá a gente decide junto.”",
            porque: "Diminui a pessoa que estava do seu lado.",
          },
          {
            texto: "Sem problema! Depois me fala o que ele achou.",
            reacao: "“Falo sim.” Uma semana depois, nada.",
            porque: "Você deixa a venda na mão de alguém que nunca conversou com você.",
          },
        ],
      },
      {
        pergunta: "Qual o melhor próximo passo?",
        certa: {
          texto:
            "Que tal uma conversa de quinze minutos nós três? Assim ele pergunta direto, e você não precisa explicar tudo.",
          reacao: "“Boa, ele pergunta muito mesmo. Quinta de manhã?”",
          porque: "Tira um peso dela e coloca quem decide na conversa.",
        },
        erradas: [
          {
            texto: "Vou te mandar um PDF de vinte páginas para você mostrar a ele.",
            reacao: "“Tá bom, eu encaminho.”",
            porque: "Ninguém lê, e a dúvida do sócio continua sem resposta.",
          },
          {
            texto: "Fecha agora para garantir o valor, e depois você explica para ele.",
            reacao: "“Não, assim eu arrumo briga.”",
            porque:
              "Pede que ela esconda a decisão do sócio. Quebra a confiança e costuma acabar em cancelamento.",
          },
        ],
      },
      {
        pergunta: "Na conversa a três, como começar?",
        certa: {
          texto:
            "Vou resumir o que conversamos, e você me diz se falta algo. Depois a gente vê em quanto tempo isso se paga.",
          reacao: "“Pode ser. É isso que eu queria ver.”",
          porque: "Coloca o sócio no mesmo ponto e já responde à pergunta dele.",
        },
        erradas: [
          {
            texto: "Como a sua sócia já aprovou, falta só o seu ok.",
            reacao: "“Ela não me disse que tinha aprovado.”",
            porque: "Cria um problema entre os dois.",
          },
          {
            texto: "Vou fazer a apresentação completa de novo, desde o começo.",
            reacao: "Ele olha o relógio duas vezes.",
            porque: "Quinze minutos viram uma hora, e a dúvida dele fica para o fim.",
          },
        ],
      },
    ],
    desfecho: "Os dois decidiram juntos, com a mesma informação.",
    licao: "vendas-closer-duvidas",
  },
  {
    id: "mes-que-vem",
    titulo: "Gostou, mas quer deixar para o mês que vem",
    onde: "WhatsApp",
    cena: "Depois da reunião, a pessoa escreve: “adorei, mas vou deixar para o mês que vem”.",
    momentos: [
      {
        pergunta: "O que mais ajuda nesta hora?",
        certa: {
          texto: "Do SPIN, a implicação: ver junto com ela o que muda em um mês de espera.",
          porque: "Ela gostou, mas ainda não vê o custo de esperar.",
        },
        erradas: [
          {
            texto: "Do CLOSER, o reforço: cuidar da decisão que ela tomou.",
            porque: "O reforço vem depois do sim. Ela ainda não decidiu.",
          },
          {
            texto: "Do SPIN, a situação: perguntar de novo como tudo funciona hoje.",
            porque: "Isso você já sabe desde a reunião. Ela sente que você não ouviu.",
          },
        ],
      },
      {
        pergunta: "Qual mensagem você manda?",
        certa: {
          texto: "Pode ser. Só para eu entender: o que vai estar diferente no mês que vem?",
          reacao: "“Na verdade nada. É que este mês tem muita conta junta.”",
          porque: "Sem pressionar, chega ao motivo real: é o caixa.",
        },
        erradas: [
          {
            texto: "Se deixar para depois, não garanto a vaga nem o valor.",
            reacao: "“Tudo bem, se não der, não deu.”",
            porque: "Ameaça. E se a vaga existir no mês que vem, você perde a palavra.",
          },
          {
            texto: "Combinado! Te chamo no mês que vem.",
            reacao: "“Isso!” No outro mês, o assunto esfriou.",
            porque: "Você aceitou sem descobrir o motivo.",
          },
        ],
      },
      {
        pergunta: "O motivo é o caixa deste mês. O que propor?",
        certa: {
          texto:
            "Dá para começar agora pela primeira parte e deixar o pagamento maior para o dia 10. Isso cabe no seu mês?",
          reacao: "“Assim cabe. Pode mandar.”",
          porque: "Ajusta a forma de pagar ao problema dela, sem baixar o valor.",
        },
        erradas: [
          {
            texto: "Consigo tirar trinta por cento se você fechar hoje.",
            reacao: "“Ué, então dava para ser mais barato desde o começo?”",
            porque: "O problema era a data, e agora ela desconfia do preço.",
          },
          {
            texto: "Pega um empréstimo pequeno, o retorno paga rapidinho.",
            reacao: "“Não, dívida eu não faço.”",
            porque: "Coloca a pessoa em risco para salvar a sua venda.",
          },
        ],
      },
    ],
    desfecho: "Ela começou neste mês, e o pagamento coube no caixa.",
    licao: "vendas-spin-implicacao",
  },
  {
    id: "comparando-propostas",
    titulo: "Está comparando três propostas",
    onde: "Ligação",
    cena: "A pessoa já tem duas propostas na mão e quer a sua. Ela avisa: “vou escolher até sexta”.",
    momentos: [
      {
        pergunta: "Qual método combina mais com esta conversa?",
        certa: {
          texto: "CLOSER: ela já vai decidir. Falta saber o que pesa na escolha.",
          porque: "O problema e o prazo estão claros. O seu trabalho é ajudar a decidir bem.",
        },
        erradas: [
          {
            texto: "SPIN desde o começo, até ela perceber que precisa do serviço.",
            porque: "Quem pediu três propostas já sabe que precisa.",
          },
          {
            texto: "Nenhum: mandar a proposta com o menor preço das três.",
            porque:
              "Você nem sabe se ela escolhe por preço, e já entrou na disputa que ninguém ganha.",
          },
        ],
      },
      {
        pergunta: "O que perguntar antes de mandar a sua?",
        certa: {
          texto: "Nas duas que você recebeu, do que você gostou e o que ficou faltando?",
          reacao: "“Gostei do preço de uma. Mas nenhuma me explicou quem faz o trabalho.”",
          porque: "Ela conta, com as palavras dela, como vai escolher.",
        },
        erradas: [
          {
            texto: "Quanto elas cobraram? Eu cubro qualquer valor.",
            reacao: "“Vou mandar então para você ver.”",
            porque: "Você virou só mais um número na comparação.",
          },
          {
            texto: "Toma cuidado, tem muita gente ruim nesse mercado.",
            reacao: "“Elas me pareceram sérias.”",
            porque: "Critica escolhas que ela mesma fez.",
          },
        ],
      },
      {
        pergunta: "Como apresentar a sua proposta?",
        certa: {
          texto:
            "Começo por quem vai cuidar do seu caso e como vocês vão se falar. Depois o que está incluso e o valor.",
          reacao: "“Era isso que eu queria saber.”",
          porque: "Abre com o que faltou nas outras, que é o que decide para ela.",
        },
        erradas: [
          {
            texto: "Começo pela história da empresa e pelos nossos prêmios.",
            reacao: "“Legal… e o valor?”",
            porque: "Fala de você, e ela já tinha dito o que queria ouvir.",
          },
          {
            texto: "Mando por e-mail e espero até sexta.",
            reacao: "Ela lê as três e escolhe a mais barata.",
            porque: "Sem conversa, só dá para comparar o preço.",
          },
        ],
      },
    ],
    desfecho: "Ela escolheu você, mesmo sem ser a mais barata, porque sabia quem ia cuidar dela.",
    licao: "vendas-closer-problema",
  },
  {
    id: "pediu-desconto",
    titulo: "Quer fechar, mas pede desconto",
    onde: "Reunião",
    cena: "A pessoa entendeu tudo e gostou. Na hora de fechar, pergunta: “e qual é o desconto?”.",
    momentos: [
      {
        pergunta: "O que você responde?",
        certa: {
          texto: "Boa pergunta. O valor passou do que você tinha planejado, ou é para fechar bem?",
          reacao: "“Passou um pouco. Eu tinha pensado em uns duzentos a menos.”",
          porque: "Separa quem tem um limite de verdade de quem só quer negociar.",
        },
        erradas: [
          {
            texto: "Para você, faço dez por cento.",
            reacao: "“E quinze?”",
            porque: "Quem dá sem perguntar mostra que o primeiro preço não era sério.",
          },
          {
            texto: "Não trabalhamos com desconto.",
            reacao: "“Nossa. Então vou pensar.”",
            porque: "Você tem o direito de não dar, mas encerrou a conversa em vez de entender.",
          },
        ],
      },
      {
        pergunta: "Faltam duzentos reais. Como resolver?",
        certa: {
          texto:
            "Dá para chegar nesse valor tirando uma parte. O que você sente que não precisa agora?",
          reacao: "“Acho que as artes extras. Isso a gente faz aqui.”",
          porque: "Muda o valor junto com a entrega. Ninguém sai perdendo.",
        },
        erradas: [
          {
            texto: "Tudo bem, faço pelos duzentos a menos, com tudo incluso.",
            reacao: "“Ótimo!” E no mês seguinte, ela pede desconto de novo.",
            porque: "Mesma entrega por menos ensina a pessoa a sempre pedir.",
          },
          {
            texto: "Duzentos reais não é nada perto do que você vai ganhar.",
            reacao: "“Para mim é.”",
            porque: "Quem decide o que é pouco é ela.",
          },
        ],
      },
      {
        pergunta: "Vocês chegaram a um acordo. E agora?",
        certa: {
          texto:
            "Fica assim: tudo, menos as artes extras, por esse valor. Mando o contrato agora, e começamos na segunda. Certo?",
          reacao: "“Certo. Pode mandar.”",
          porque: "Repete o combinado e já diz o próximo passo com data.",
        },
        erradas: [
          {
            texto: "Perfeito! Vou ver certinho e te mando durante a semana.",
            reacao: "“Tá.” E ela continua olhando outras opções.",
            porque: "Ela disse sim, e você deu tempo para a dúvida voltar.",
          },
          {
            texto: "E se eu colocar as artes por só mais cem reais?",
            reacao: "“Ué, mas a gente não tinha acabado de tirar?”",
            porque: "Reabre o que já estava resolvido.",
          },
        ],
      },
    ],
    desfecho: "Fechou pelo valor que cabia, sem você trabalhar de graça.",
    licao: "vendas-closer-duvidas",
  },
  {
    id: "nao-e-para-ele",
    titulo: "O seu serviço não resolve o caso dela",
    onde: "Reunião",
    cena: "No meio da conversa, você percebe que a pessoa precisa de outra coisa. Ela está animada e pronta para pagar.",
    momentos: [
      {
        pergunta: "O que fazer primeiro?",
        certa: {
          texto:
            "Deixa eu conferir: o que você precisa agora é [necessidade], e tem que ser neste mês. É isso?",
          reacao: "“Isso mesmo. É o mais urgente.”",
          porque: "Confirma antes de concluir. Você pode ter entendido errado.",
        },
        erradas: [
          {
            texto: "Seguir a apresentação. Se ela quer pagar, é com ela.",
            reacao: "Ela paga, e em um mês pede o dinheiro de volta.",
            porque: "Venda errada custa mais do que venda perdida.",
          },
          {
            texto: "Encerrar a conversa: “a gente não faz isso”.",
            reacao: "“Ah… e quem faz?”",
            porque: "Você pode não vender, e ainda assim ajudar.",
          },
        ],
      },
      {
        pergunta: "Era isso mesmo. O que você fala?",
        certa: {
          texto:
            "Vou ser sincero: o que eu faço não resolve isso agora. Quem resolve é um profissional de [área].",
          reacao: "“Nossa, obrigada por falar. Todo mundo só quer vender.”",
          porque: "Diz a verdade e aponta o caminho.",
        },
        erradas: [
          {
            texto: "A gente nunca fez, mas dá para adaptar e tentar.",
            reacao: "“Hum… tentar?”",
            porque: "Ela viraria o seu teste, e pagando.",
          },
          {
            texto: "Meu serviço também ajuda um pouco nisso, de um jeito indireto.",
            reacao: "“Indireto como?”",
            porque: "Força um encaixe, e a decepção vem depois.",
          },
        ],
      },
      {
        pergunta: "Como terminar a conversa?",
        certa: {
          texto:
            "Quando isso estiver resolvido, o meu serviço passa a fazer sentido. Posso te chamar em março para saber como foi?",
          reacao: "“Pode sim! E tenho uma amiga que precisa disso agora.”",
          porque: "Deixa a porta aberta, com data. A confiança rende até indicação.",
        },
        erradas: [
          {
            texto: "Boa sorte! Qualquer coisa, estou por aqui.",
            reacao: "“Obrigada!” E cada um segue o seu caminho.",
            porque: "Foi gentil, mas perdeu o contato com alguém que gostou de você.",
          },
          {
            texto: "Já que eu te ajudei, me passa o nome de três amigos?",
            reacao: "“Ah… agora não lembro de ninguém.”",
            porque: "A ajuda virou cobrança.",
          },
        ],
      },
    ],
    desfecho: "Você perdeu uma venda errada e ganhou uma indicação certa.",
    licao: "vendas-closer-destino",
  },
  {
    id: "faltou-na-reuniao",
    titulo: "Marcou a reunião e não apareceu",
    onde: "WhatsApp",
    cena: "A reunião era às 14h. São 14h10, e a pessoa não entrou nem avisou.",
    momentos: [
      {
        pergunta: "Qual mensagem você manda agora?",
        certa: {
          texto: "Oi! Já estou na sala, te espero até 14h15. Se complicou por aí, me avisa.",
          reacao: "Às 14h40: “Desculpa! Tive um imprevisto na loja.”",
          porque: "Avisa sem culpar, e dá uma saída para quem se enrolou.",
        },
        erradas: [
          {
            texto: "Você esqueceu da nossa reunião?",
            reacao: "Ela lê, fica com vergonha e não responde.",
            porque: "Soa como bronca. A vergonha afasta.",
          },
          {
            texto: "Não mandar nada e esperar ela explicar.",
            reacao: "Ela também não manda nada, por vergonha.",
            porque: "O silêncio dos dois encerra a venda.",
          },
        ],
      },
      {
        pergunta: "Ela pediu desculpa. E agora?",
        certa: {
          texto: "Acontece! Consigo hoje às 17h ou amanhã às 9h. Qual fica melhor?",
          reacao: "“Amanhã às 9h.”",
          porque: "Resolve em uma mensagem, enquanto ela ainda quer compensar.",
        },
        erradas: [
          {
            texto: "Sem problema. Quando puder, me fala um horário.",
            reacao: "“Combinado, te falo.” E não falou.",
            porque: "Deu trabalho para quem já está sem tempo.",
          },
          {
            texto: "Tudo bem, mas da próxima vez preciso que avise antes.",
            reacao: "“Ok.” O clima esfriou.",
            porque: "Você tem razão, e mesmo assim perde a conversa.",
          },
        ],
      },
      {
        pergunta: "Como diminuir a chance de ela faltar de novo?",
        certa: {
          texto:
            "Marcado! Vou levar a conta dos seus horários vagos já pronta. Às 8h eu te mando o link.",
          reacao: "“Quero ver essa conta! Até amanhã.”",
          porque: "Dá um motivo para vir e um lembrete perto da hora.",
        },
        erradas: [
          {
            texto: "Marcado! Por favor, não falte.",
            reacao: "“Pode deixar.”",
            porque: "Lembra a falha, mas não dá nenhum motivo para vir.",
          },
          {
            texto: "Marcado! Então já te adianto o preço por aqui.",
            reacao: "“Ah, então acho que nem precisa da reunião.”",
            porque: "Você entregou o fim da conversa antes do começo.",
          },
        ],
      },
    ],
    desfecho: "Ela entrou no horário, curiosa para ver a conta.",
    licao: "vendas-closer-motivo",
  },
  {
    id: "duvida-depois-do-sim",
    titulo: "Pagou ontem e hoje está em dúvida",
    onde: "WhatsApp",
    cena: "A pessoa fechou ontem à tarde. Hoje cedo ela escreve: “será que eu não me precipitei?”.",
    momentos: [
      {
        pergunta: "O que você responde?",
        certa: {
          texto:
            "É normal bater essa dúvida. O que te deixou assim: o valor, o prazo ou outra coisa?",
          reacao: "“É que eu nem sei o que acontece agora.”",
          porque: "Acolhe e descobre o motivo. Ela quer saber o próximo passo, e não desistir.",
        },
        erradas: [
          {
            texto: "O contrato já foi assinado, então agora é seguir.",
            reacao: "“Vou ver com um advogado se posso cancelar.”",
            porque: "Uma dúvida pequena virou briga.",
          },
          {
            texto: "Se quiser, eu cancelo agora mesmo.",
            reacao: "“Ah… então cancela.”",
            porque: "Ela só queria segurança, e você ofereceu a saída antes de ouvir.",
          },
        ],
      },
      {
        pergunta: "Ela não sabe o que acontece agora. O que mandar?",
        certa: {
          texto:
            "Hoje você recebe a lista do que separar. Na quinta às 10h, a gente começa. E sou eu que cuido de você.",
          reacao: "“Ufa. Assim eu fico mais tranquila.”",
          porque: "Três coisas concretas: o que, quando e com quem.",
        },
        erradas: [
          {
            texto: "Fica tranquila! Nossa equipe entra em contato em breve.",
            reacao: "“Em breve quando?”",
            porque: "“Em breve” é justamente o que está deixando ela ansiosa.",
          },
          {
            texto: "Olha aqui o depoimento de vinte clientes nossos.",
            reacao: "“Legal, mas o que eu faço agora?”",
            porque: "Depoimento ajuda a decidir. Ela já decidiu, e quer saber o que vem.",
          },
        ],
      },
      {
        pergunta: "Como fechar essa conversa?",
        certa: {
          texto:
            "Você me contou que quer parar de responder cliente no domingo. É por aí que vamos começar.",
          reacao: "“É isso! Obrigada por lembrar.”",
          porque: "Lembra o motivo dela, com as palavras dela.",
        },
        erradas: [
          {
            texto: "Aproveitando, quer já incluir o plano de vídeos?",
            reacao: "“Calma, nem começamos.”",
            porque: "Ela estava em dúvida há cinco minutos.",
          },
          {
            texto: "Prometo que você vai ficar rica com isso.",
            reacao: "“Rica? Hum…”",
            porque: "Promessa exagerada traz a dúvida de volta.",
          },
        ],
      },
    ],
    desfecho: "A dúvida passou, e ela já começou a separar o que você pediu.",
    licao: "vendas-closer-reforco",
  },
  ...PRIMEIRO_CONTATO,
  ...NA_REUNIAO,
  ...DECISAO_E_DEPOIS,
];

/** Onde a resposta fica em `vendas_treinos`. */
export const itemDaSituacao = (id: string): string => `situacao:${id}`;

/** 2 = acertou as três decisões; 1 = duas; 0 = menos. */
export const resultadoDaSituacao = (acertos: number): Resultado =>
  acertos === 3 ? 2 : acertos === 2 ? 1 : 0;

export const opcoesDoMomento = (m: Momento, semente: number): Opcao[] =>
  embaralhar(
    [{ ...m.certa, certa: true }, ...m.erradas.map((e) => ({ ...e, certa: false }))],
    sorteador(semente),
  );
