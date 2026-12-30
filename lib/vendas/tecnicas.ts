/**
 * AS TÉCNICAS DE VENDA (Vendas › Técnicas): jogadas curtas, cada uma para um momento da conversa. O método
 * (`metodos.ts`) é o caminho inteiro; a técnica se usa na hora. O texto tem o formato de uma lição, mais quando usar
 * e quando NÃO usar, e segue o mesmo caminho: a agência edita pelo aplicativo e a resposta do exercício fica em
 * `vendas_treinos`. O `id` vai para o banco: não se troca. Funções PURAS.
 */
import { z } from "zod";

import { normalizar } from "./banco";
import { MAIS_TECNICAS } from "./mais-tecnicas";
import { textoDaLicaoSchema, textoDe } from "./metodos";

export const MOMENTOS = [
  { id: "abrir", rotulo: "Abrir a conversa", etapa: "Abertura" },
  { id: "descobrir", rotulo: "Descobrir", etapa: "Diagnóstico" },
  { id: "apresentar", rotulo: "Apresentar", etapa: "Solução" },
  { id: "preco", rotulo: "Falar o preço", etapa: "Investimento" },
  { id: "objecao", rotulo: "Tratar a dúvida", etapa: "Objeção" },
  { id: "fechar", rotulo: "Fechar", etapa: "Fechamento" },
  { id: "retomar", rotulo: "Retomar", etapa: "Fechamento" },
] as const;
export type Momento = (typeof MOMENTOS)[number]["id"];

export const textoDaTecnicaSchema = textoDaLicaoSchema
  .extend({
    quando: z.string().trim().min(1).max(300),
    naoUse: z.string().trim().min(1).max(300),
  })
  .strict();
export type TextoDaTecnica = z.infer<typeof textoDaTecnicaSchema>;

/** A técnica que a agência criou no aplicativo: guarda também o momento, porque não há uma original no código. */
export const tecnicaNovaSchema = textoDaTecnicaSchema
  .extend({ momento: z.enum(MOMENTOS.map((m) => m.id) as [Momento, ...Momento[]]) })
  .strict();
export type TecnicaNova = z.infer<typeof tecnicaNovaSchema>;

/** O id de uma técnica criada no aplicativo. */
const NOVA = "vendas-tecnica-nova-";
export const idDeTecnicaNova = (uuid: string): string => NOVA + uuid;
export const ID_DE_TECNICA_NOVA = /^vendas-tecnica-nova-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export interface Tecnica extends TextoDaTecnica {
  id: string;
  momento: Momento;
}

/** Na ordem da conversa. Dentro do mesmo momento, fica a ordem em que estavam. */
const naOrdem = (tecnicas: readonly Tecnica[]): Tecnica[] =>
  MOMENTOS.flatMap((m) => tecnicas.filter((t) => t.momento === m.id));

const PRIMEIRAS: readonly Tecnica[] = [
  {
    id: "vendas-tecnica-quebra-gelo",
    momento: "abrir",
    nome: "Quebra-gelo de verdade",
    ideia: "Comece por algo que você viu sobre a pessoa.",
    quando: "No primeiro minuto, enquanto a pessoa se ajeita.",
    naoUse: "Se ela entrou com pressa ou já foi direto ao assunto. Vá junto com ela.",
    explicacao:
      "Antes da reunião, olhe o site ou o perfil por dois minutos e escolha uma coisa que chamou a sua atenção. Comente e faça uma pergunta fácil de responder.\n\nUm minuto basta. O objetivo é a pessoa falar primeiro e perceber que você se preparou.",
    fale: "Vi que vocês abriram a segunda unidade este ano. Como foi esse começo?",
    evite: "Elogio que serviria para qualquer pessoa, como “adorei o trabalho de vocês”.",
    cena: "Você vai falar com a dona de uma confeitaria que acabou de lançar uma linha sem açúcar. Como começar?",
    certa: {
      texto: "Vi a linha sem açúcar que vocês lançaram. De onde veio a ideia?",
      porque: "É sobre ela, é fácil de responder e mostra que você olhou antes.",
    },
    erradas: [
      {
        texto: "Tudo bem? E esse calor, hein? Aí também está assim?",
        porque: "Não atrapalha, mas gasta o minuto em que você poderia mostrar que se preparou.",
      },
      {
        texto: "Parabéns pelo trabalho de vocês, é incrível! Vou te mostrar o que a gente faz.",
        porque: "O elogio é vago, e a conversa já virou sobre você.",
      },
    ],
  },
  {
    id: "vendas-tecnica-combinado",
    momento: "abrir",
    nome: "O combinado do começo",
    ideia: "Diga como a conversa vai andar e como ela termina.",
    quando: "Logo depois do quebra-gelo, em toda reunião.",
    naoUse: "Em conversa rápida por mensagem. Ali, uma frase sobre o próximo passo já basta.",
    explicacao:
      "Conte o tempo, os passos e o que vocês decidem no fim. Deixe claro que “não” é uma resposta aceita.\n\nIsso tira o peso da conversa e evita o “vou pensar” sem motivo, porque a pessoa já sabe que você vai pedir uma decisão.",
    fale: "Temos 40 minutos. Primeiro entendo o seu caso, depois mostro como ajudaria. No fim, você me diz se faz sentido seguir ou não. Pode ser?",
    evite: "Combinar no começo e não cobrar a decisão no fim.",
    cena: "A reunião acabou de começar e vocês já conversaram um pouco. O que dizer antes da primeira pergunta?",
    certa: {
      texto:
        "Em meia hora eu entendo o seu caso e mostro um caminho. No fim, me diz sim ou não, sem problema. Combinado?",
      porque: "Dá tempo, passos e um final claro. E a pessoa concorda antes de começar.",
    },
    erradas: [
      {
        texto: "Vou te apresentar a empresa e, se sobrar tempo, você me conta do seu negócio.",
        porque: "O caso dela ficou por último, e ninguém sabe como a conversa acaba.",
      },
      {
        texto: "Fica à vontade, é só um bate-papo, sem compromisso nenhum.",
        porque: "Parece leve, mas torna estranho pedir uma decisão no final.",
      },
    ],
  },
  {
    id: "vendas-tecnica-conta-mais",
    momento: "descobrir",
    nome: "“Me conta mais”",
    ideia: "Peça detalhe antes de mudar de assunto.",
    quando: "Quando a pessoa cita um problema de passagem.",
    naoUse: "Se ela já contou tudo e está repetindo. Aí é hora de resumir.",
    explicacao:
      "A primeira resposta quase sempre é a versão curta. O motivo verdadeiro aparece na segunda ou na terceira.\n\nEm vez de seguir a sua lista, fique no assunto e alterne dois pedidos: “me conta mais sobre isso” e “me dá um exemplo recente”. O primeiro aprofunda, o segundo traz um fato.\n\nPare quando achar a causa. “Os contatos são ruins” pode ser, no fundo, um anúncio que atrai quem não pode pagar.",
    fale: "Você falou que a agenda anda furada. Me conta mais sobre isso.",
    evite: "Ouvir o problema e já dizer “a gente resolve isso”.",
    cena: "A pessoa diz: “o movimento caiu um pouco nos últimos meses”. O que responder?",
    certa: {
      texto: "Caiu como? Me dá um exemplo de um mês bom e de um mês de agora.",
      porque: "Transforma “um pouco” em algo que vocês dois conseguem enxergar.",
    },
    erradas: [
      {
        texto: "Entendi. E quantas pessoas trabalham aí com você hoje?",
        porque: "Você pulou justamente a parte que doía.",
      },
      {
        texto: "Isso é comum, e o nosso serviço foi feito exatamente para esse caso.",
        porque: "Você ofereceu a solução sem saber o tamanho nem a causa do problema.",
      },
    ],
  },
  {
    id: "vendas-tecnica-repetir",
    momento: "descobrir",
    nome: "Repetir as últimas palavras",
    ideia: "Devolva o fim da frase em tom de pergunta e espere.",
    quando: "Quando a pessoa usa uma palavra forte ou vaga, como “complicado” ou “traumatizada”.",
    naoUse: "Várias vezes seguidas. Duas ou três na conversa inteira já bastam.",
    explicacao:
      "Repita de uma a três palavras do que a pessoa acabou de dizer, com tom de curiosidade, e fique em silêncio. Ela explica sozinha, sem sentir que está num interrogatório.\n\nQuem popularizou o uso em negociação foi Chris Voss.",
    fale: "Dor de cabeça?",
    evite: "Repetir e continuar falando. O silêncio depois é o que faz funcionar.",
    cena: "A pessoa diz: “a última empresa que contratei foi uma decepção”. Qual a melhor resposta?",
    certa: {
      texto: "Uma decepção?",
      porque: "Curto e curioso. Ela conta o que aconteceu, e você descobre o que não pode repetir.",
    },
    erradas: [
      {
        texto: "Pode ficar tranquila, com a gente isso nunca vai acontecer.",
        porque: "Você prometeu sem saber o que deu errado.",
      },
      {
        texto: "Nossa, que chato. Qual empresa era? Conheço várias que trabalham mal.",
        porque: "Leva a conversa para falar mal de alguém, e não para o que ela precisa.",
      },
    ],
  },
  {
    id: "vendas-tecnica-dar-nome",
    momento: "descobrir",
    nome: "Dar nome ao que a pessoa sente",
    ideia: "Comece com “parece que…” e deixe a pessoa confirmar.",
    quando: "Quando você percebe medo, pressa ou desconfiança no jeito de falar.",
    naoUse: "Para dizer que a pessoa está nervosa ou errada. Fale da situação, sem julgar.",
    explicacao:
      "Diga em voz alta o que você percebeu: “parece que…”, “dá a impressão de que…”. Se acertar, a pessoa relaxa e conta mais. Se errar, ela corrige, e você aprende do mesmo jeito.\n\nPrefira “parece que” a “eu acho que”, para a conversa seguir sobre ela.",
    fale: "Parece que você já tentou resolver isso antes e saiu cansada.",
    evite: "Emendar um “mas” logo depois. Ele apaga o que você acabou de reconhecer.",
    cena: "A pessoa responde curto e pergunta duas vezes se tem multa para sair. O que dizer?",
    certa: {
      texto: "Parece que você já ficou presa num contrato que não funcionou.",
      porque: "Toca no medo que está por trás da pergunta e abre espaço para ela contar.",
    },
    erradas: [
      {
        texto: "Não tem multa. Podemos seguir para a apresentação?",
        porque: "Respondeu a pergunta e deixou o medo intacto. Ele volta no fechamento.",
      },
      {
        texto: "Você está desconfiada, mas pode confiar, somos sérios.",
        porque: "Aponta o dedo para ela e pede confiança em vez de conquistar.",
      },
    ],
  },
  {
    id: "vendas-tecnica-custo-de-esperar",
    momento: "descobrir",
    nome: "O custo de não fazer nada",
    ideia: "Faça a conta de quanto custa deixar como está.",
    quando: "Quando o problema é real, mas a pessoa trata como algo que pode esperar.",
    naoUse: "Com quem já está aflito. Aumentar o susto de quem está mal é pressão.",
    explicacao:
      "Pergunte os números para a pessoa e faça a conta junto com ela, em voz alta. A conta tem que ser dela: se você chutar, ela não acredita.\n\nDepois pergunte como fica daqui a seis meses se nada mudar, e ouça.",
    fale: "São quatro faltas por semana, a R$ 150 cada. Dá uns R$ 2.400 por mês. Faz sentido essa conta para você?",
    evite: "Inventar um número grande para assustar.",
    cena: "A pessoa diz que perde “uns clientes” por demorar a responder, mas que dá para levar. O que perguntar?",
    certa: {
      texto: "Quantos por semana, mais ou menos? E quanto costuma valer cada um?",
      porque: "Com os números dela, a própria pessoa enxerga o tamanho do problema.",
    },
    erradas: [
      {
        texto: "Você deve estar perdendo uns dez mil por mês, sabia?",
        porque: "É um chute seu. Se ela duvidar do número, duvida do resto.",
      },
      {
        texto: "Se dá para levar, então podemos conversar de novo no próximo semestre.",
        porque: "Você aceitou o “dá para levar” sem ajudar a pessoa a fazer a conta.",
      },
    ],
  },
  {
    id: "vendas-tecnica-somar-antes",
    momento: "preco",
    nome: "Somar o valor antes do preço",
    ideia: "Lembre o que a pessoa ganha e só então diga quanto custa.",
    quando: "Na hora de falar o investimento, com o diagnóstico já feito.",
    naoUse: "Se a pessoa pediu o preço direto. Dê o valor ou a faixa, e depois explique.",
    explicacao:
      "Repita em voz alta o que ela contou que precisa e ligue cada parte da entrega a um desses pontos. Três já bastam.\n\nQuando o preço chega, ele é comparado com o que resolve, e não com nada.",
    fale: "Você me falou das faltas, da demora para responder e dos domingos perdidos. O plano cuida dos três. O investimento é de R$ 1.200 por mês.",
    evite: "Listar vinte itens da entrega. A pessoa se perde e fica só com o número.",
    cena: "Está na hora do preço. A pessoa contou que perde pedidos à noite e que gasta o domingo na planilha. Como dizer?",
    certa: {
      texto:
        "Os pedidos da noite passam a ser respondidos e a planilha sai do seu domingo. Fica R$ 900 por mês.",
      porque: "O preço chega junto do que ela mesma disse que queria resolver.",
    },
    erradas: [
      {
        texto:
          "São 12 relatórios, 4 painéis, 3 integrações, suporte e treinamento, tudo por R$ 900 por mês.",
        porque: "É muita coisa, e nada tem a ver com o que ela contou.",
      },
      {
        texto: "Então, o valor é um pouquinho alto, mas olha, vale muito a pena.",
        porque: "Você pediu desculpa pelo preço antes de ela achar caro.",
      },
    ],
  },
  {
    id: "vendas-tecnica-preco-e-silencio",
    momento: "preco",
    nome: "Diga o preço e fique em silêncio",
    ideia: "Depois do número, quem fala é a pessoa.",
    quando: "Logo depois de dizer o investimento.",
    naoUse: "Se a pessoa não entendeu a forma de pagamento. Explique, e aí espere.",
    explicacao:
      "O silêncio depois do preço incomoda quem vende. Por isso, muita gente já emenda um desconto ou uma justificativa que ninguém pediu.\n\nDiga o valor com calma, em uma frase, e conte até dez por dentro. A pessoa está pensando, e o que ela disser primeiro é o que importa.",
    fale: "O investimento é de R$ 1.200 por mês.",
    evite: "Completar com “mas a gente pode ver um desconto”.",
    cena: "Você disse o preço, e a pessoa está quieta há cinco segundos. O que fazer?",
    certa: {
      texto: "Esperar, com calma, até ela falar.",
      porque: "Ela está fazendo a conta. A primeira frase dela mostra o que pesa.",
    },
    erradas: [
      {
        texto: "Dizer que dá para parcelar e que, se fechar hoje, sai mais barato.",
        porque: "Você baixou o preço para alguém que ainda não reclamou dele.",
      },
      {
        texto: "Voltar a explicar tudo o que está incluso, para ela lembrar.",
        porque: "Interrompe a conta dela e passa a impressão de insegurança.",
      },
    ],
  },
  {
    id: "vendas-tecnica-do-maior",
    momento: "preco",
    nome: "Do maior para o menor",
    ideia: "Mostre primeiro o plano mais completo.",
    quando: "Quando você tem duas ou três opções de verdade para oferecer.",
    naoUse: "Se só uma opção serve para a pessoa. Mostre essa, e explique por quê.",
    explicacao:
      "O primeiro número que a pessoa ouve vira a régua dos outros. Se você começa pelo menor, o completo parece caro. Se começa pelo completo, os outros ficam mais leves.\n\nTodas as opções precisam existir e ser boas. No fim, diga qual você escolheria no lugar dela.",
    fale: "Tem o completo, de R$ 2.000, e o essencial, de R$ 1.200. Pelo que você me contou, eu começaria pelo essencial.",
    evite: "Criar uma opção cara que ninguém compra, só para empurrar a do meio.",
    cena: "Você tem dois planos: R$ 600 e R$ 1.500. O menor resolve o caso dela. Como apresentar?",
    certa: {
      texto:
        "O completo é R$ 1.500 e inclui o que você ainda não usa. O de R$ 600 já resolve. Eu iria nele.",
      porque: "Mostra os dois e recomenda com honestidade. Você ganha confiança para depois.",
    },
    erradas: [
      {
        texto: "O de R$ 600 é bem simples. Todo mundo acaba preferindo o de R$ 1.500.",
        porque: "Empurra o mais caro sem ligar ao caso dela.",
      },
      {
        texto: "Temos vários planos. Vou te mandar a tabela e você escolhe com calma.",
        porque: "Ela contou o caso para receber uma recomendação, e recebeu uma tabela.",
      },
    ],
  },
  {
    id: "vendas-tecnica-reconhecer-e-perguntar",
    momento: "objecao",
    nome: "Reconhecer e perguntar",
    ideia: "Antes de responder, mostre que ouviu e descubra o motivo.",
    quando: "Em qualquer objeção, como primeira reação.",
    naoUse: "Se ela já explicou o motivo com clareza. Perguntar de novo parece que você não ouviu.",
    explicacao:
      "São dois passos: uma frase que mostra respeito pela dúvida e uma pergunta que descobre o que está por trás.\n\nA mesma frase, “está caro”, pode ser falta de dinheiro, comparação com outro ou medo de não funcionar. Cada uma pede uma resposta diferente.",
    fale: "Faz sentido olhar bem o valor. Está caro em relação a quê?",
    evite: "Começar a resposta com “mas”.",
    cena: "A pessoa diz: “preciso ver com meu sócio”. O que responder?",
    certa: {
      texto: "Claro, é uma decisão dos dois. O que você acha que ele vai querer saber?",
      porque: "Respeita o sócio e já prepara a conversa que os dois vão ter.",
    },
    erradas: [
      {
        texto: "Mas você não tem autonomia para decidir isso sozinho?",
        porque: "Constrange a pessoa e trata o sócio como obstáculo.",
      },
      {
        texto: "Sem problema. Me avisa depois do que vocês decidirem.",
        porque: "É educado, mas deixa a pessoa sozinha para explicar a sua oferta.",
      },
    ],
  },
  {
    id: "vendas-tecnica-isolar",
    momento: "objecao",
    nome: "“E se isso estivesse resolvido?”",
    ideia: "Descubra se aquela é mesmo a única dúvida.",
    quando: "Quando a pessoa dá um motivo para não seguir e você quer saber se há outros.",
    naoUse: "Se você não tem como resolver aquele ponto. Ela vai cobrar a promessa.",
    explicacao:
      "Imagine com a pessoa que aquele ponto já foi resolvido e pergunte o que mais faltaria. Se ela disser “nada”, vocês cuidam só dele. Se aparecer outra coisa, essa era a dúvida principal.\n\nAssim você não passa meia hora respondendo o que não pesava.",
    fale: "Se o prazo estivesse resolvido, tinha mais alguma coisa que te impediria de começar?",
    evite: "Usar a resposta para encurralar: “então, se eu resolver, você fecha agora?”.",
    cena: "A pessoa diz que só não começa por causa da forma de pagamento. Como conferir?",
    certa: {
      texto: "Entendi. Tirando o pagamento, o resto faz sentido para você ou ficou outra dúvida?",
      porque: "Separa a dúvida principal das outras, com espaço para ela ser sincera.",
    },
    erradas: [
      {
        texto: "Se eu parcelar em dez vezes, você assina agora?",
        porque: "Você cedeu antes de saber se era só isso, e ainda colocou pressão.",
      },
      {
        texto: "O pagamento a gente vê depois. Deixa eu te mostrar mais uma parte.",
        porque: "Fugiu do ponto que ela disse que impede. Ele volta maior.",
      },
    ],
  },
  {
    id: "vendas-tecnica-antecipar",
    momento: "objecao",
    nome: "Falar da dúvida antes dela",
    ideia: "Traga você a objeção que sempre aparece.",
    quando: "Quando quase todo cliente trava no mesmo ponto, antes de falar o preço.",
    naoUse: "Com uma lista de dúvidas que a pessoa nem tinha. Escolha uma só.",
    explicacao:
      "Conte que aquela dúvida é comum e responda com calma, antes que ela vire um motivo para parar. Dito por você, parece honestidade. Respondido depois, parece defesa.\n\nInclua a parte menos bonita: o que exige trabalho, o que demora, para quem não serve.",
    fale: "Uma coisa que todo mundo me pergunta: no primeiro mês, o resultado ainda é pequeno. É o mês de arrumar a casa.",
    evite: "Trazer a dúvida e deixar sem resposta.",
    cena: "Quase todo cliente seu se assusta com o tempo de implantação, de 30 dias. O que fazer?",
    certa: {
      texto: "Contar dos 30 dias antes do preço e mostrar o que acontece em cada semana.",
      porque: "A pessoa recebe a informação com a explicação junto, e confia mais em você.",
    },
    erradas: [
      {
        texto: "Falar do prazo só se ela perguntar, para não criar uma objeção.",
        porque: "Ela descobre depois e sente que você escondeu.",
      },
      {
        texto: "Dizer que costuma ser rápido, e que depende de cada caso.",
        porque: "É vago e cria uma expectativa que você sabe que não vai cumprir.",
      },
    ],
  },
  {
    id: "vendas-tecnica-zero-a-dez",
    momento: "fechar",
    nome: "De 0 a 10",
    ideia: "Peça uma nota e descubra o que falta para o 10.",
    quando: "Depois da apresentação, antes de pedir a decisão.",
    naoUse: "Logo no começo, ou se a pessoa já disse sim. Quem já decidiu quer o próximo passo.",
    explicacao:
      "Explique a escala: 0 é “não quero nem ouvir falar”, 10 é “vamos começar”. Ouça a nota e faça duas perguntas, nesta ordem.\n\nPrimeiro: “por que 8, e não 6?”. A pessoa diz em voz alta o que gostou. Depois: “o que falta para o 10?”. A objeção aparece sozinha, e aí você trata.\n\nSe a nota for 5 ou menos, não tente fechar. Volte ao diagnóstico: alguma coisa importante não foi entendida.",
    fale: "De 0 a 10, sendo 0 ‘nunca mais me liga’ e 10 ‘vamos começar’, onde você está agora?",
    evite: "Ouvir “8” e comemorar, sem perguntar o que falta.",
    cena: "A pessoa deu nota 7. Qual a melhor próxima pergunta?",
    certa: {
      texto: "Legal! E por que 7, e não 5?",
      porque: "Ela mesma lista o que gostou. Depois disso, perguntar o que falta fica leve.",
    },
    erradas: [
      {
        texto: "Só 7? O que eu fiz de errado?",
        porque: "Coloca a pessoa para consolar você, e ela para de ser sincera.",
      },
      {
        texto: "7 já é uma nota boa! Vamos fechar, então?",
        porque: "Pulou o que falta. A dúvida continua lá e volta como “vou pensar”.",
      },
    ],
  },
  {
    id: "vendas-tecnica-resumo",
    momento: "fechar",
    nome: "Fechar pelo resumo",
    ideia: "Junte o que a pessoa disse e peça a decisão.",
    quando: "No fim de uma conversa longa, com vários assuntos.",
    naoUse: "Se você ainda não sabe o que é mais importante para ela. Pergunte antes.",
    explicacao:
      "Em três frases: onde ela está, aonde quer chegar e como vocês chegam lá. Use as palavras dela.\n\nConfirme se esqueceu algo e faça uma pergunta direta. Se o resumo estiver certo, a decisão parece o passo natural.",
    fale: "Hoje você perde pedidos à noite e quer dobrar as entregas até junho. O plano cuida disso em três etapas. Esqueci alguma coisa? Podemos começar?",
    evite: "Resumir o seu serviço em vez do caso da pessoa.",
    cena: "Vocês conversaram por 40 minutos e a pessoa gostou. Como caminhar para o fim?",
    certa: {
      texto:
        "Deixa eu ver se entendi: hoje é assim, você quer chegar ali e o caminho é este. É isso? Então podemos começar?",
      porque: "Mostra que ouviu, confere e pede a decisão com clareza.",
    },
    erradas: [
      {
        texto: "Bom, é isso. Qualquer dúvida, estou à disposição.",
        porque: "A conversa boa terminou sem ninguém pedir a decisão.",
      },
      {
        texto: "Resumindo: temos suporte, painel, relatório e dez anos de mercado. Vamos fechar?",
        porque: "O resumo é sobre você. O problema dela sumiu bem na hora de decidir.",
      },
    ],
  },
  {
    id: "vendas-tecnica-duas-opcoes",
    momento: "fechar",
    nome: "Duas opções",
    ideia: "Ofereça dois caminhos para começar.",
    quando: "Quando a pessoa já mostrou que quer seguir e só falta combinar como.",
    naoUse: "Antes do sim. Perguntar “pix ou cartão?” para quem está em dúvida é truque.",
    explicacao:
      "Decidir entre dois caminhos é mais fácil do que responder “e agora?”. Use para data, forma de pagamento ou plano.\n\nAs duas opções precisam ser boas para a pessoa, e “nenhuma das duas” tem que ser uma resposta tranquila.",
    fale: "Para começar, fica melhor na terça às 10h ou na quinta à tarde?",
    evite: "Dar cinco opções. Muita escolha trava a decisão.",
    cena: "A pessoa diz: “gostei, quero fazer”. O que responder?",
    certa: {
      texto: "Que bom! Prefere começar nesta quinta ou na próxima segunda?",
      porque: "O sim já veio. Duas datas transformam a vontade em compromisso.",
    },
    erradas: [
      {
        texto: "Que bom! Me avisa quando ficar bom para você.",
        porque: "Devolveu o trabalho para ela, e a vontade esfria.",
      },
      {
        texto: "Que bom! Deixa eu te mostrar mais três coisas que a gente faz.",
        porque: "Ela já decidiu. Continuar vendendo só cria dúvida nova.",
      },
    ],
  },
  {
    id: "vendas-tecnica-proximo-passo",
    momento: "fechar",
    nome: "Próximo passo marcado",
    ideia: "Nenhuma conversa acaba sem data.",
    quando: "Sempre que a decisão não sair na hora.",
    naoUse: "Se a pessoa disse um não claro. Agradeça e deixe a porta aberta.",
    explicacao:
      "Pergunte o que ela precisa para decidir e marque a próxima conversa ali mesmo, com dia, hora e quem participa.\n\nQuem sai com data marcada costuma voltar. Quem sai com “te aviso” costuma sumir, mesmo tendo gostado.",
    fale: "Você conversa com o seu sócio na quarta. Marcamos os três na quinta às 14h, quinze minutos?",
    evite: "Terminar com “qualquer coisa, me chama”.",
    cena: "A pessoa quer pensar até a semana que vem. O que combinar?",
    certa: {
      texto: "Claro. O que você quer olhar com calma? E terça às 10h, te ligo para decidirmos?",
      porque: "Você descobre a dúvida e sai com dia e hora.",
    },
    erradas: [
      {
        texto: "Claro, pensa com calma. Semana que vem eu te mando uma mensagem.",
        porque: "“Semana que vem” não é data, e você não sabe no que ela vai pensar.",
      },
      {
        texto: "Se deixar para a semana que vem, não garanto esse preço.",
        porque: "Pressão. Se não for verdade, você perde a confiança e a venda.",
      },
    ],
  },
  {
    id: "vendas-tecnica-motivo-novo",
    momento: "retomar",
    nome: "Um motivo novo para voltar",
    ideia: "Cada retorno leva algo útil para a pessoa.",
    quando: "Quando a conversa esfriou depois de uma reunião ou proposta.",
    naoUse: "No dia seguinte a um pedido de tempo. Respeite a data que vocês combinaram.",
    explicacao:
      "“Conseguiu ver?” só lembra a pessoa de que ela está devendo uma resposta. Volte com algo sobre o caso dela: um exemplo parecido, uma ideia, uma resposta que faltou.\n\nTermine com uma pergunta fácil, que se responde em uma linha.",
    fale: "Lembrei do que você falou sobre as faltas. Fiz um exemplo da mensagem que resolveria isso. Quer que eu te mande?",
    evite: "Mandar “oi, sumida!” ou “só passando para saber”.",
    cena: "Faz seis dias que a pessoa recebeu a proposta e não respondeu. Qual a melhor mensagem?",
    certa: {
      texto: "Pensei no seu caso e achei um jeito de começar só pela parte da agenda. Te explico?",
      porque: "Traz algo novo, sobre o problema dela, e pede uma resposta curta.",
    },
    erradas: [
      {
        texto: "Oi! Conseguiu dar uma olhada na proposta?",
        porque: "Não traz nada novo, e faz a pessoa se sentir cobrada.",
      },
      {
        texto: "Oi! Vi que você não respondeu. Desistiu de crescer o seu negócio?",
        porque: "Provoca culpa. Mesmo quando responde, a pessoa responde irritada.",
      },
    ],
  },
  {
    id: "vendas-tecnica-ultima-mensagem",
    momento: "retomar",
    nome: "A última mensagem",
    ideia: "Avise que vai parar de chamar e deixe a porta aberta.",
    quando: "Depois de três ou quatro retornos sem resposta.",
    naoUse: "Como ameaça, ou se você vai continuar mandando mensagem mesmo assim.",
    explicacao:
      "Diga com leveza que entendeu que não é o momento e que vai parar de chamar. Muita gente responde justamente aí, porque ficou fácil dizer sim ou não.\n\nSe não responder, cumpra o que disse. Você para de gastar tempo, e a pessoa lembra de você com respeito.",
    fale: "Imagino que agora não seja a hora, e tudo bem. Vou parar de te chamar por aqui. Se um dia quiser retomar, é só me mandar um oi.",
    evite: "Escrever com mágoa: “já que você não me responde…”.",
    cena: "Você já mandou quatro mensagens boas, e nada. O que fazer agora?",
    certa: {
      texto: "Escrever que vai parar de chamar, sem cobrança, e que a conversa continua aberta.",
      porque: "Dá uma saída fácil e respeita a pessoa. É a que mais recebe um “calma, quero sim”.",
    },
    erradas: [
      {
        texto: "Mandar mensagem todo dia, até ela responder alguma coisa.",
        porque: "A pessoa bloqueia o seu número, e você perde a chance de depois.",
      },
      {
        texto: "Parar sem avisar e tirar o contato da lista.",
        porque: "Às vezes ela só estava ocupada. Uma mensagem de despedida resolve a dúvida.",
      },
    ],
  },
];

export const TECNICAS: readonly Tecnica[] = naOrdem([...PRIMEIRAS, ...MAIS_TECNICAS]);

export type TecnicasEditadas = Readonly<Record<string, TextoDaTecnica>>;

/** O texto guardado (JSON) → a técnica; `null` = não vale, e a original segue. */
export function lerTextoDaTecnica(bruto: string): TextoDaTecnica | null {
  try {
    return textoDaTecnicaSchema.parse(JSON.parse(bruto));
  } catch {
    return null;
  }
}

/** O mesmo, para uma técnica criada no aplicativo. */
export function lerTecnicaNova(bruto: string): TecnicaNova | null {
  try {
    return tecnicaNovaSchema.parse(JSON.parse(bruto));
  } catch {
    return null;
  }
}

/** As técnicas do aplicativo, com as que a agência editou por cima, e as que ela criou. */
export const tecnicasEmVigor = (
  editadas: TecnicasEditadas,
  novas: readonly Tecnica[] = [],
): Tecnica[] => naOrdem([...TECNICAS.map((t) => ({ ...t, ...editadas[t.id] })), ...novas]);

export const textoDaTecnica = (t: Tecnica): TextoDaTecnica => ({
  ...textoDe(t),
  quando: t.quando,
  naoUse: t.naoUse,
});

/** Todas as palavras escritas precisam aparecer em algum lugar da técnica. */
export function buscarTecnicas(tecnicas: readonly Tecnica[], busca: string): Tecnica[] {
  const palavras = normalizar(busca).split(" ").filter(Boolean);
  if (palavras.length === 0) return [...tecnicas];
  return tecnicas.filter((t) => {
    const momento = MOMENTOS.find((m) => m.id === t.momento)!.rotulo;
    const tudo = normalizar(
      [t.nome, t.ideia, t.quando, t.explicacao, t.fale, t.evite, momento].join(" "),
    );
    return palavras.every((p) => tudo.includes(p));
  });
}
