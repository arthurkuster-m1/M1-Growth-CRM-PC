/** Exemplos do CLOSER. Texto escrito para o app, sem cliente real. A ordem vai para o banco: novos entram no fim. */
import { exemplo, type Exemplos } from "./tipos";

export const CLOSER: Exemplos = {
  "vendas-closer-motivo": [
    exemplo(
      "A pessoa preencheu o seu formulário ontem e atendeu a ligação hoje. Como começar?",
      [
        "Você pediu contato ontem. O que estava acontecendo aí que te fez preencher?",
        "Volta ao momento em que ela decidiu procurar ajuda.",
      ],
      [
        "Vi que você tem interesse. Vou te explicar como funciona. São três planos, e o do meio é o que mais sai.",
        "Você sabe que ela tem interesse, mas não sabe em quê.",
      ],
      [
        "Você ainda tem interesse no serviço?",
        "Dá a chance de um “não” automático antes de a conversa existir.",
      ],
    ),
    exemplo(
      "Você pergunta por que ela veio, e a resposta é: “quero crescer”. O que dizer?",
      [
        "Crescer como? E por que agora, e não no ano passado?",
        "“Crescer” todo mundo quer. O “por que agora” mostra o que mudou.",
      ],
      ["Ótimo, então você veio ao lugar certo!", "Comemora uma resposta que ainda não diz nada."],
      [
        "Quanto você quer crescer: vinte, trinta ou cinquenta por cento?",
        "Pula o motivo e vai para a meta. Ainda não se sabe o que moveu a pessoa.",
      ],
    ),
    exemplo(
      "A pessoa diz logo de cara: “vi o seu vídeo e gostei”. Como aproveitar?",
      [
        "Que bom! Qual parte fez você pensar “isso acontece comigo”?",
        "Transforma o elogio no motivo dela.",
      ],
      [
        "Fico feliz! Tenho vários outros, depois te mando.",
        "Recebe o elogio e perde a porta que ela abriu.",
      ],
      [
        "Legal! Então você já conhece o nosso trabalho, vamos aos valores?",
        "Gostar de um vídeo não é ter decidido comprar.",
      ],
    ),
    exemplo(
      "Depois de dois minutos de conversa boa sobre futebol, como entrar no assunto?",
      [
        "Bom demais! Me conta: o que te trouxe aqui hoje?",
        "Uma passagem natural, com uma pergunta aberta sobre ela.",
      ],
      [
        "Bom, vamos ao que interessa, que o tempo é curto.",
        "Faz parecer que a conversa boa foi perda de tempo.",
      ],
      [
        "Continuar no futebol até ela tocar no assunto.",
        "Ela espera que você conduza. O tempo acaba, e nada andou.",
      ],
    ),
    exemplo(
      "A pessoa responde: “foi o meu marido que mandou eu vir”. O que perguntar?",
      [
        "E você, o que acha? O que ele viu que precisa mudar?",
        "Inclui a opinião dela e descobre o motivo de quem mandou.",
      ],
      [
        "Então é melhor eu falar direto com ele.",
        "Diminui quem está na sua frente e pode ajudar na decisão.",
      ],
      [
        "Sem problema, vou te passar as informações e você leva para ele.",
        "Ela vira um recado, e você continua sem saber o motivo.",
      ],
    ),
    exemplo(
      "Um cliente antigo, que tinha parado, marcou uma conversa. Qual a melhor primeira pergunta?",
      [
        "Que bom te ver de novo! O que aconteceu que te fez voltar a pensar nisso?",
        "Recebe bem e busca o motivo de agora, que pode ser outro.",
      ],
      [
        "Eu sabia que você ia voltar! Vamos retomar de onde parou? Seu cadastro ainda está aqui.",
        "Pode soar como “eu avisei”, e o motivo de hoje fica escondido.",
      ],
      [
        "Por que você tinha parado naquela época?",
        "Vale perguntar depois. Como primeira pergunta, parece cobrança.",
      ],
    ),
    exemplo(
      "Pelo WhatsApp, chega: “boa tarde, gostaria de um orçamento”. O que responder?",
      [
        "Boa tarde! Faço sim. O que você precisa resolver, e para quando?",
        "Diz sim ao pedido e pergunta o motivo em uma frase curta.",
      ],
      [
        "Boa tarde! Os valores vão de R$ 500 a R$ 5.000. Depende do que você quiser incluir.",
        "Uma faixa enorme, sem contexto. Ela não sabe em qual ponta está.",
      ],
      [
        "Boa tarde! Só passo orçamento em reunião.",
        "Fecha a porta. Muita gente vai pedir em outro lugar.",
      ],
    ),
    exemplo(
      "A pessoa começa contando um problema muito triste da família. O que fazer?",
      [
        "Sinto muito por isso. Quer remarcar, ou te ajuda se a gente conversar agora?",
        "Primeiro a pessoa. Ela escolhe se é a hora.",
      ],
      [
        "Entendo. E como isso afeta as suas vendas?",
        "Usa a dor dela como gancho. Quebra a confiança.",
      ],
      ["Fingir que não ouviu e voltar para a pauta.", "Ela percebe a frieza e não se abre mais."],
    ),
    exemplo(
      "Você já sabe o motivo, porque ela contou por mensagem. O que fazer no começo da reunião?",
      [
        "Você me escreveu que perdeu duas pessoas da equipe. Continua sendo isso o que mais pesa?",
        "Mostra que você leu e confirma se ainda é esse o motivo.",
      ],
      [
        "Perguntar de novo o motivo, como se não tivesse lido.",
        "Ela repete tudo e sente que falou à toa.",
      ],
      [
        "Pular essa parte, porque você já sabe.",
        "O motivo pode ter mudado, e falar dele aquece a conversa.",
      ],
    ),
  ],
  "vendas-closer-problema": [
    exemplo(
      "Você fez o resumo, e a pessoa disse: “é mais ou menos isso”. O que fazer?",
      [
        "O que eu entendi errado ou deixei de fora?",
        "“Mais ou menos” quer dizer que falta algo. Pergunte antes de seguir.",
      ],
      [
        "Ótimo, então vamos para a solução. Preparei uns slides que mostram tudo o que a gente faz.",
        "Você vai apresentar em cima de um problema que ela não reconheceu inteiro.",
      ],
      [
        "Repetir o resumo mais devagar.",
        "O problema não era a velocidade. Alguma parte está errada.",
      ],
    ),
    exemplo(
      "A dona da padaria falou vinte minutos: equipe, forno, movimento fraco à tarde. Como resumir?",
      [
        "A manhã vai bem, à tarde a loja esvazia, e você quer encher esse horário. É isso?",
        "Uma frase curta com o ponto de hoje, o desejo e a trava.",
      ],
      [
        "Você falou da equipe, do forno, do fornecedor, da tarde, da vitrine e do aluguel, certo?",
        "É uma lista, e não um resumo. O principal continua escondido.",
      ],
      [
        "Resumindo: a gestão da padaria precisa melhorar.",
        "Vago e com cara de crítica. Ela não disse isso.",
      ],
    ),
    exemplo(
      "A pessoa usou a expressão “estou enxugando gelo”. No resumo, o que você fala?",
      [
        "Você trabalha o dia todo e sente que está enxugando gelo, porque o cliente não volta. É isso?",
        "Usa a imagem dela. Ela se sente ouvida.",
      ],
      [
        "Você tem um problema de retenção de clientes. É isso?",
        "Troca as palavras dela por um termo técnico. O sentimento se perde.",
      ],
      [
        "Você está desmotivada com o negócio. É isso?",
        "É a sua interpretação. Ela pode estar cansada, e não desmotivada.",
      ],
    ),
    exemplo(
      "Você acha que há um segundo problema que a pessoa não percebeu. Onde ele entra?",
      [
        "Resumir só o que ela disse e depois perguntar: “posso te mostrar mais uma coisa que notei?”.",
        "Primeiro ela confirma o que é dela. Depois você pede licença para somar.",
      ],
      [
        "Colocar no meio do resumo, para parecer que ela falou.",
        "Ela nota que não disse aquilo e desconfia do resto.",
      ],
      [
        "Guardar para você e usar na hora da objeção.",
        "Parece carta na manga. Se é importante para ela, conte agora.",
      ],
    ),
    exemplo(
      "Na conversa apareceram uma meta e um problema, mas nenhum número. Vale resumir assim?",
      [
        "Antes de resumir, só me ajuda: “encher a agenda” seriam quantos clientes por semana?",
        "Com o número, o resumo fica concreto e serve para a proposta.",
      ],
      [
        "Resumir com um número que você acha que faz sentido.",
        "Se estiver errado, o resumo todo perde a força.",
      ],
      [
        "Resumir sem número, porque ela não gosta de conta.",
        "Sem saber quanto é “cheia”, ninguém sabe quando deu certo.",
      ],
    ),
    exemplo(
      "O casal discorda: ele acha que falta cliente, ela acha que falta organização. Como dar nome ao problema?",
      [
        "Um vê falta de cliente, o outro vê falta de organização. Resolvendo qual primeiro, os dois ficam mais tranquilos?",
        "Coloca as duas visões na mesa, sem escolher lado, e pede uma prioridade.",
      ],
      [
        "Concordar com quem parece decidir.",
        "Você ganha uma pessoa e perde a outra, que também opina na compra.",
      ],
      ["Dizer que os dois têm razão e seguir.", "Agrada, mas não há acordo sobre o problema."],
    ),
    exemplo(
      "No WhatsApp, a pessoa mandou cinco áudios. Como responder?",
      [
        "Ouvi tudo! Entendi que o maior nó é a entrega atrasar na sexta. É isso mesmo?",
        "Prova que você ouviu, resume em uma linha e pede a confirmação.",
      ],
      ["Ouvi! Vamos marcar uma reunião?", "Ela gastou cinco áudios e não sabe se você entendeu."],
      [
        "Desculpa, não consigo ouvir áudio agora. Pode escrever? Se puder, em tópicos.",
        "Pede que ela faça tudo de novo.",
      ],
    ),
    exemplo(
      "Ela confirmou: “é exatamente isso!”. O que você faz em seguida?",
      [
        "E o que você já tentou para resolver?",
        "Com o problema combinado, o próximo passo é entender o que já não funcionou.",
      ],
      ["Resolver isso custa R$ 900 por mês.", "Do problema ao preço, sem passar pela solução."],
      [
        "Resumir mais uma vez, para reforçar. Assim ela não esquece o tamanho do que contou.",
        "Ela já confirmou. Repetir esfria a conversa.",
      ],
    ),
    exemplo(
      "A pessoa disse: “o problema sou eu, sou muito desorganizada”. Como você resume?",
      [
        "Então você atende, vende e ainda cuida da agenda sem ajuda, e as coisas escapam. É isso?",
        "Troca a culpa pelo fato: é trabalho demais para uma pessoa só.",
      ],
      [
        "Então o problema é a sua desorganização. É isso?",
        "Repete a culpa. Ela sai pior do que entrou.",
      ],
      ["Que nada, você é ótima!", "Gentil, mas nega o que ela sente e não dá nome a nada."],
    ),
  ],
  "vendas-closer-passado": [
    exemplo(
      "A pessoa diz: “já tentei de tudo”. O que perguntar?",
      [
        "Do que você tentou, o que chegou mais perto de funcionar?",
        "“De tudo” vira uma tentativa concreta, e você descobre o que dá para aproveitar.",
      ],
      [
        "De tudo não, porque ainda não tentou com a gente! Você vai ver que com a gente é bem diferente.",
        "Soa como piada pronta. O cansaço dela merecia mais.",
      ],
      ["Então talvez o problema seja outro.", "Parece que a culpa é dela, e a conversa trava."],
    ),
    exemplo(
      "A loja fez promoção o ano todo e vendeu, mas não sobrou dinheiro. Qual a melhor pergunta?",
      [
        "Quem comprou na promoção voltou depois pelo preço normal?",
        "Mostra o que faltou nas promoções sem dizer que foram um erro.",
      ],
      [
        "Promoção o ano todo queima a marca. Quem te orientou a fazer isso?",
        "Critica a escolha e ainda procura um culpado.",
      ],
      ["E quanto de desconto vocês davam?", "É só um detalhe. Não explica por que não sobrou."],
    ),
    exemplo(
      "Ela contratou alguém que você conhece e que trabalha mal. O que dizer?",
      [
        "O que você gostou no trabalho deles, e o que faltou?",
        "Neutro. Você aprende o que manter e o que fazer diferente.",
      ],
      ["Ah, eles… já ouvi muita história.", "A fofoca faz a pessoa pensar no que você diria dela."],
      [
        "Eles são bons! Estranho não ter dado certo. Será que vocês mandaram tudo o que eles pediram?",
        "Não é verdade, e joga a dúvida para o lado dela.",
      ],
    ),
    exemplo(
      "A pessoa nunca tentou nada. O problema existe há dois anos. O que perguntar?",
      [
        "O que fez isso ficar para depois durante esse tempo?",
        "O que segurou por dois anos pode segurar de novo. Melhor saber agora.",
      ],
      [
        "Dois anos? Por que você deixou chegar a esse ponto?",
        "É bronca. Ela se justifica em vez de explicar.",
      ],
      [
        "Pular para a solução, já que não há passado para olhar.",
        "Não fazer nada também é uma história, e tem um motivo.",
      ],
    ),
    exemplo(
      "Ela tentou resolver sozinha com vídeos da internet por seis meses. Como reagir?",
      [
        "Seis meses é dedicação. Em que parte você travou?",
        "Valoriza o esforço e descobre onde ela precisa de ajuda.",
      ],
      [
        "Vídeo de internet não funciona, por isso existe profissional.",
        "Desvaloriza seis meses de trabalho dela.",
      ],
      [
        "Então você já sabe tudo, vai ser fácil!",
        "Se soubesse tudo, não estaria ali. Ela pode se sentir mal.",
      ],
    ),
    exemplo(
      "A pessoa conta que o serviço anterior funcionou, mas ela parou de pagar. O que explorar?",
      [
        "Se estava funcionando, o que fez você parar?",
        "Pode ter sido o preço, a falta de tempo ou de acompanhamento. Isso muda a sua proposta.",
      ],
      [
        "Então é só voltar a fazer o que fazia antes.",
        "Você ignora o motivo da parada, e ela vai parar de novo.",
      ],
      [
        "Você ficou devendo para eles?",
        "Invade e desconfia dela. Não ajuda a vender nem a entender.",
      ],
    ),
    exemplo(
      "Ela está contando a terceira tentativa que falhou e ficou desanimada. O que você faz?",
      [
        "Pelo que você contou, faltou acompanhamento nas três. Faz sentido para você?",
        "Acha o ponto em comum. O passado vira pista, e não só frustração.",
      ],
      [
        "Perguntar pela quarta, a quinta e a sexta tentativa. Quanto mais histórias ela contar, melhor você entende o caso.",
        "Já há material suficiente. Ficar no passado só pesa.",
      ],
      ["Garantir que dessa vez vai dar certo.", "Ela ouviu isso três vezes."],
    ),
    exemplo(
      "A clínica diz que fez anúncio e “não veio ninguém”. Como descobrir o que houve?",
      [
        "Não chegou mensagem nenhuma, ou chegou e as pessoas não marcaram?",
        "Separa dois problemas bem diferentes: atrair e atender.",
      ],
      [
        "Com certeza segmentaram errado.",
        "Você ainda não viu nada e já deu o diagnóstico, com termo técnico.",
      ],
      [
        "Anúncio funciona para todo mundo, deve ter sido azar. Tenta de novo no mês que vem.",
        "Azar não se conserta. Você perdeu a chance de entender.",
      ],
    ),
    exemplo(
      "Você entendeu o que faltou na tentativa anterior: ninguém dava retorno. Como guardar isso para a proposta?",
      [
        "Então, para dar certo agora, você precisa saber toda semana o que foi feito. É isso?",
        "Transforma a falha antiga em uma condição clara da nova proposta.",
      ],
      [
        "Pode ficar tranquila que aqui a gente responde.",
        "Promessa solta. Falta dizer como e quando.",
      ],
      [
        "Não comentar, para não lembrar da experiência ruim.",
        "Ela não esqueceu. Vai virar objeção no final.",
      ],
    ),
  ],
  "vendas-closer-destino": [
    exemplo(
      "Você vende um sistema de agenda para clínicas. Qual frase vende o destino?",
      [
        "Você abre o dia e já sabe quem confirmou, sem ninguém ter passado a tarde no telefone.",
        "Uma cena que ela consegue ver, ligada ao dia a dia.",
      ],
      [
        "É um sistema na nuvem, com painel, integração e relatórios em tempo real. Funciona no computador e no celular.",
        "São peças do avião. Ela não vê o que muda para ela.",
      ],
      ["É o melhor sistema de agenda do mercado.", "Todo mundo diz isso. Não mostra lugar nenhum."],
    ),
    exemplo(
      "A pessoa quer viajar sem o celular tocar. Seu serviço organiza a equipe. Como apresentar?",
      [
        "Você viaja, e a equipe sabe o que fazer com cada pedido. Chegamos nisso em três passos.",
        "O destino é dela, e o caminho parece curto.",
      ],
      [
        "Fazemos o mapeamento dos processos e a matriz de responsabilidades. Depois vem a fase de implantação e ajustes.",
        "Está certo, mas não fala da viagem.",
      ],
      [
        "Em uma semana você já pode viajar tranquila!",
        "Prazo que depende de muita coisa. Se falhar, a culpa é da promessa.",
      ],
    ),
    exemplo(
      "Seu serviço tem oito etapas. Quantas você mostra?",
      [
        "Junto as oito em três partes e digo o que muda para ela em cada uma.",
        "Três partes dá para lembrar e contar para outra pessoa.",
      ],
      [
        "As oito, para mostrar que é um trabalho completo. Quanto mais etapas, mais valor ela enxerga.",
        "Parece difícil e demorado. Ela se cansa antes de começar.",
      ],
      ["Nenhuma. Digo que cuidamos de tudo.", "Sem ver o caminho, ela não acredita que chega."],
    ),
    exemplo(
      "No meio da apresentação, a pessoa pergunta: “e que ferramenta vocês usam?”. O que fazer?",
      [
        "Usamos esta aqui. É ela que avisa o cliente na véspera. Era isso que você queria saber?",
        "Responde curto, liga ao que importa e confere.",
      ],
      [
        "Abrir a ferramenta e mostrar todas as telas.",
        "Uma pergunta de um minuto virou uma aula de vinte.",
      ],
      [
        "Isso é detalhe técnico, não precisa se preocupar.",
        "Ela perguntou porque se importa. Parece que você esconde algo.",
      ],
    ),
    exemplo(
      "Você quer mostrar o resultado de outro cliente. Qual o melhor jeito?",
      [
        "Uma loja parecida com a sua levou quatro meses para encher a terça. Cada caso é um caso, mas o caminho é esse.",
        "Um caso real, com tempo e sem prometer que vai ser igual.",
      ],
      [
        "Todos os nossos clientes dobram as vendas.",
        "“Todos” e “dobram” não se sustentam numa pergunta.",
      ],
      [
        "Mostrar o nome e os números de um cliente, sem ter pedido autorização a ele.",
        "Quem está ouvindo pensa: “vão fazer isso comigo também”.",
      ],
    ),
    exemplo(
      "A pessoa ouviu a apresentação inteira calada. O que você faz no final?",
      [
        "De tudo o que eu mostrei, o que mais faria diferença para você?",
        "Faz ela falar e mostra qual parte do destino importa.",
      ],
      ["Entendeu tudo?", "Quase todo mundo diz “entendi”, mesmo sem entender."],
      [
        "Já que não tem dúvida, vamos ao preço. O investimento fica em R$ 800 por mês.",
        "Silêncio não é aceitação. Pode ser dúvida ou desinteresse.",
      ],
    ),
    exemplo(
      "Ela contou que tem vergonha da fachada da loja. Você faz reformas. Como vender o destino?",
      [
        "Você vai passar em frente e ter vontade de tirar foto. Primeiro o projeto, depois a obra em duas semanas.",
        "Fala do sentimento que ela quer ter e mostra um caminho simples.",
      ],
      [
        "Usamos massa acrílica, tinta premium e estrutura metálica galvanizada.",
        "Material importa, mas ela está comprando orgulho da loja.",
      ],
      [
        "Realmente, a fachada está feia. Dá para melhorar muito.",
        "Confirma a vergonha em vez de mostrar para onde ir.",
      ],
    ),
    exemplo(
      "Existe uma parte chata no caminho: ela vai precisar de duas horas por semana no começo. Você conta?",
      [
        "Sim: “no primeiro mês, preciso de duas horas suas por semana. Depois cai para quase nada”.",
        "Quem sabe do esforço antes não se sente enganada depois.",
      ],
      ["Não. Ela descobre quando começar.", "No primeiro pedido de tempo, a confiança cai."],
      ["Só se ela perguntar.", "Ela não sabe que precisa perguntar. Contar é papel seu."],
    ),
    exemplo(
      "Pelo WhatsApp, ela pede: “me explica rapidinho como funciona?”. O que mandar?",
      [
        "Em três passos: a gente entende o seu mês, organiza as contas e te avisa antes de cada prazo. O que mais te preocupa hoje?",
        "Curto, em passos, e devolve com uma pergunta.",
      ],
      [
        "Um áudio de seis minutos explicando tudo.",
        "Ela pediu rapidinho. Vai ficar para depois, e o depois não vem.",
      ],
      [
        "É complicado explicar por aqui. Melhor marcar uma reunião.",
        "Se é complicado de explicar, parece complicado de usar.",
      ],
    ),
  ],
  "vendas-closer-duvidas": [
    exemplo(
      "Você falou o preço, e ela respondeu: “nossa, achei caro”. O que dizer?",
      [
        "Entendo. Caro comparado com o quê?",
        "Descobre se é com outro orçamento, com o caixa ou com o que ela esperava.",
      ],
      [
        "Consigo fazer dez por cento a menos.",
        "Baixou sem saber o motivo. Agora ela acha que era mesmo caro.",
      ],
      ["Caro é continuar perdendo cliente!", "Frase pronta. Rebate em vez de escutar."],
    ),
    exemplo(
      "Ela diz: “não sei se funciona para o meu tipo de negócio”. Como seguir?",
      [
        "Boa dúvida. O que o seu negócio tem de diferente que te preocupa?",
        "Traz a preocupação exata, e você responde só a ela.",
      ],
      [
        "Funciona para qualquer negócio.",
        "Parece que você não ouviu. O caso dela é o que importa.",
      ],
      [
        "Já atendi mais de cem empresas, pode confiar. Se deu certo com todas elas, vai dar com você também.",
        "Cem empresas não respondem se serve para a dela.",
      ],
    ),
    exemplo(
      "Você respondeu à dúvida sobre o prazo. Como saber se ficou resolvido?",
      [
        "Isso responde, ou ainda ficou alguma ponta sobre o prazo?",
        "Fecha uma dúvida antes de abrir outra.",
      ],
      [
        "Seguir em frente. Se tiver dúvida, ela fala. Perguntar pode criar uma dúvida nova.",
        "Muita gente não fala. Vai para casa com a dúvida.",
      ],
      ["Viu? O prazo não era um problema.", "Parece que você ganhou uma discussão."],
    ),
    exemplo(
      "Ela trouxe três dúvidas juntas: preço, tempo e contrato. O que fazer?",
      [
        "Anotei as três. Qual delas, resolvida, já te deixaria mais segura?",
        "Organiza e começa pela que mais pesa.",
      ],
      [
        "Responder às três de uma vez, bem rápido.",
        "As respostas se misturam, e nenhuma fica clara.",
      ],
      [
        "Responder à mais fácil e deixar as outras passarem. Se forem importantes, ela pergunta de novo.",
        "Ela percebe que você desviou.",
      ],
    ),
    exemplo(
      "A pessoa pergunta: “e se eu não gostar?”. Seu contrato permite sair com aviso de 30 dias. O que responder?",
      [
        "Você avisa com 30 dias e a gente encerra. Está escrito nesta página. O que te faria não gostar?",
        "Mostra a regra de verdade e descobre o medo.",
      ],
      ["Você vai gostar, todo mundo gosta.", "Ela pediu uma regra e recebeu uma torcida."],
      ["Se já está pensando em sair, talvez não seja a hora.", "Pune uma pergunta justa."],
    ),
    exemplo(
      "Ela diz: “preciso ver com a minha esposa”. Qual a melhor resposta?",
      [
        "Claro, vejam juntos. O que você acha que ela vai perguntar?",
        "Respeita a decisão dos dois e já prepara a conversa.",
      ],
      ["Mas o negócio é seu ou dela?", "Provoca e desrespeita. A venda acaba ali."],
      [
        "Tudo bem. Me chama depois que falar com ela. Fico por aqui, sem pressa nenhuma.",
        "Fica sem data e sem saber qual é a dúvida.",
      ],
    ),
    exemplo(
      "Depois de três respostas suas, ela continua dizendo “não sei”. O que fazer?",
      [
        "Tem alguma coisa que você ainda não me falou e que está pesando? Pode dizer, sem problema.",
        "A dúvida verdadeira costuma ser outra. O convite é gentil.",
      ],
      [
        "Dar uma quarta explicação, mais completa.",
        "Mais informação não resolve uma dúvida que ninguém disse.",
      ],
      ["Pressionar: “então é sim ou não?”.", "Sob pressão, a resposta mais segura é não."],
    ),
    exemplo(
      "Ela foi clara: “obrigada, mas não quero seguir”. O que você faz?",
      [
        "Agradeço por me falar. Se um dia mudar, me chama. Posso saber o que mais pesou?",
        "Respeita o não, aprende com ele e deixa a porta aberta.",
      ],
      [
        "E se eu fizer pela metade do preço?",
        "Não respeita a resposta e destrói o valor do seu trabalho.",
      ],
      [
        "Você vai se arrepender quando o concorrente passar na frente. Depois não diga que eu não avisei.",
        "É ameaça. Ela nunca mais volta nem indica.",
      ],
    ),
    exemplo(
      "Ela pergunta algo que você não sabe responder. O que dizer?",
      [
        "Não sei te dizer agora. Confirmo com a equipe e te respondo hoje até as 17h.",
        "Honesto, com hora marcada. Vale mais que um chute.",
      ],
      ["Acho que sim, deve funcionar.", "Se estiver errado, vira uma promessa quebrada."],
      ["Isso não é importante para o seu caso.", "Ela perguntou, então é importante para ela."],
    ),
  ],
  "vendas-closer-reforco": [
    exemplo(
      "O contrato foi assinado agora, na reunião. O que falar antes de desligar?",
      [
        "Você decidiu cuidar disso antes do fim do ano, como queria. Amanhã às 9h chega o primeiro passo.",
        "Lembra o motivo dela e diz o que acontece, com hora.",
      ],
      [
        "Pronto! Qualquer dúvida, estamos à disposição.",
        "Frase de rodapé. Ela desliga sem saber o que vem.",
      ],
      [
        "Você não vai se arrepender!",
        "Planta a ideia do arrependimento sem dar nenhuma segurança.",
      ],
    ),
    exemplo(
      "O primeiro encontro é só daqui a dez dias. Como cuidar desse intervalo?",
      [
        "Mandar hoje uma lista curta, no meio do caminho um recado e, na véspera, a confirmação.",
        "Três toques leves mostram que já começou.",
      ],
      [
        "Esperar o dia, para não incomodar.",
        "Dez dias de silêncio é tempo de sobra para desistir.",
      ],
      [
        "Mandar mensagem todo dia perguntando se está tudo bem.",
        "Cuidado demais vira insegurança sua.",
      ],
    ),
    exemplo(
      "Ela comprou, e quem vai atender é outra pessoa da equipe. O que fazer?",
      [
        "Apresentar as duas e contar na frente dela o que ela quer e o que a preocupa.",
        "Ela vê que não vai precisar repetir tudo.",
      ],
      [
        "Passar o contato e avisar que agora é com a outra pessoa. Ela já sabe de tudo e vai cuidar bem do caso.",
        "Parece que você sumiu depois da venda.",
      ],
      [
        "Pedir para ela contar tudo de novo no primeiro encontro.",
        "Ela contou uma vez, com cuidado. Repetir cansa e assusta.",
      ],
    ),
    exemplo(
      "À noite, ela escreve: “meu irmão disse que paguei caro”. O que responder?",
      [
        "É normal ele se preocupar. Você escolheu porque quer parar de perder pedido. Quer que eu te mande o resumo para mostrar a ele?",
        "Acolhe, lembra o motivo e dá algo concreto para ela usar.",
      ],
      ["Seu irmão não entende do assunto.", "Ela vai defender o irmão, e contra você."],
      ["Se quiser, a gente refaz o valor.", "Confirma que estava caro."],
    ),
    exemplo(
      "Qual a melhor primeira entrega para quem acabou de comprar um serviço de seis meses?",
      [
        "Algo pequeno e útil nos primeiros três dias, como arrumar a página que ela mais usa.",
        "Um resultado rápido mostra que ela decidiu bem.",
      ],
      [
        "Um cronograma de 40 páginas com todas as fases.",
        "Mostra trabalho, e não resultado. E ninguém lê.",
      ],
      [
        "Nada até o fim do primeiro mês, para entregar tudo junto. Assim o impacto fica bem maior.",
        "Um mês pagando sem ver nada.",
      ],
    ),
    exemplo(
      "Ela pagou e ficou calada. Não respondeu às duas mensagens seguintes. O que fazer?",
      [
        "Ligar rapidinho: “só quero saber se chegou tudo e se ficou alguma dúvida”.",
        "O silêncio pode ser dúvida. Uma ligação curta resolve cedo.",
      ],
      [
        "Esperar. Ela já pagou, então está tudo certo.",
        "Pagamento não garante que ela esteja tranquila.",
      ],
      [
        "Mandar: “sem resposta, não consigo começar, e o prazo é seu”. Assim ela entende a importância.",
        "Cobra e culpa no primeiro dia.",
      ],
    ),
    exemplo(
      "Na mesma ligação do sim, ela pergunta: “e quando vejo resultado?”. O que dizer?",
      [
        "No primeiro mês, a página pronta. Os pedidos costumam mudar do terceiro em diante, e a gente olha isso junto.",
        "Separa o que vem logo do que demora e combina quando olhar.",
      ],
      [
        "Rapidinho! Você vai ver.",
        "Cada um entende “rapidinho” de um jeito. Em duas semanas ela cobra.",
      ],
      ["Depende muito, não dá para saber.", "É honesto, mas deixa a pessoa sem nenhum marco."],
    ),
    exemplo(
      "Quando é uma boa hora para pedir uma indicação?",
      ["Depois da primeira entrega que ela elogiou.", "Ela viu valor e fala com vontade."],
      [
        "Junto com o pagamento, enquanto ela está animada.",
        "Ela ainda não recebeu nada para indicar.",
      ],
      ["Só no fim do contrato.", "A animação maior já passou, e você perdeu meses."],
    ),
    exemplo(
      "Você combinou de mandar a lista hoje e não vai conseguir. O que fazer?",
      [
        "Avisar agora: “a lista chega amanhã até as 10h, e não hoje. Desculpa”.",
        "Quem avisa antes mantém a confiança. Quem atrasa calado perde.",
      ],
      ["Mandar amanhã e torcer para ela não notar.", "É a primeira promessa. Ela notou."],
      [
        "Mandar uma lista pela metade só para cumprir o prazo. O resto vai depois, quando ficar pronto.",
        "Ela começa com um material ruim e fica na dúvida.",
      ],
    ),
  ],
};
