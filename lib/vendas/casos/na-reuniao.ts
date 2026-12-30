/** Situações de diagnóstico e apresentação. Texto escrito para o app, sem cliente real. */
import type { Situacao } from "../situacoes";
import { decisao, situacao } from "./pecas";

export const NA_REUNIAO: readonly Situacao[] = [
  situacao(
    "fala-sem-parar",
    "Fala muito e foge do assunto",
    "Reunião",
    "vendas-closer-problema",
    "Já são vinte minutos. A pessoa é simpática, contou da viagem, do vizinho e do antigo sócio. Faltam vinte e cinco para acabar.",
    [
      decisao(
        "Como trazer a conversa de volta?",
        [
          "Você falou do antigo sócio, e quero entender uma parte: quando ele saiu, o que ficou sem dono na empresa?",
          "“O comercial. Desde então, eu que me viro.”",
          "Usa o que ela contou como ponte para o que importa.",
        ],
        [
          "Vamos focar, que o tempo está passando e a gente ainda não falou do que interessa. Pode me responder só o que eu perguntar?",
          "Ela fica sem graça e passa a responder só sim e não.",
          "Corta quem estava à vontade.",
        ],
        [
          "Deixar falar. Uma hora ela chega lá.",
          "O tempo acabou no meio da história do vizinho.",
          "Conduzir a conversa é papel seu.",
        ],
      ),
      decisao(
        "O comercial ficou sem dono. O que perguntar?",
        [
          "Desde quando? E o que mudou nas vendas de lá para cá?",
          "“Faz um ano. Caiu quase um terço.”",
          "Vai do fato à consequência em um passo.",
        ],
        [
          "Vocês brigaram? O que aconteceu entre vocês dois para ele sair assim da empresa?",
          "Mais dez minutos de história.",
          "Curiosidade sua, que leva a conversa embora de novo.",
        ],
        ["E o que o vizinho achou disso?", "Ela riu e continuou.", "Alimenta o desvio."],
      ),
      decisao(
        "Caiu um terço. Faltam dez minutos.",
        [
          "Deixa eu ver se entendi: há um ano você vende sem ajuda, e as vendas caíram um terço. É isso que quer resolver?",
          "“É exatamente isso.”",
          "Resume a conversa toda em uma frase que ela confirma.",
        ],
        [
          "Bom, o nosso serviço custa R$ 1.200 por mês e inclui tudo o que você precisa para voltar a crescer. Vamos fechar?",
          "“Preciso ver.”",
          "Preço solto, sem mostrar o caminho.",
        ],
        [
          "Adorei te ouvir! Continuamos outro dia?",
          "“Claro!” Sem data.",
          "O melhor momento passou sem um passo.",
        ],
      ),
    ],
    "A conversa solta ganhou um resumo, e ela pediu para ver como resolver.",
  ),
  situacao(
    "cliente-calado",
    "Responde só “sim” e “não”",
    "Reunião",
    "vendas-spin-situacao",
    "A câmera está ligada, mas a pessoa quase não fala. Suas três primeiras perguntas tiveram “sim”, “não” e “normal”.",
    [
      decisao(
        "O que mudar?",
        [
          "Me conta como foi a última segunda-feira aí, desde a hora em que você abriu.",
          "“Ih, segunda foi feia. Cheguei e já tinha gente esperando…”",
          "Pedir uma história é mais fácil de responder do que uma opinião.",
        ],
        [
          "Fazer perguntas mais rápidas, para aproveitar bem o tempo e chegar logo na apresentação.",
          "“Sim.” “Não.” “Acho que sim.”",
          "O formato da pergunta é que está errado.",
        ],
        [
          "Você está desanimado hoje?",
          "“Não, sou assim mesmo.”",
          "Aponta o jeito dele e cria desconforto.",
        ],
      ),
      decisao(
        "Ele contou que havia gente esperando. E agora?",
        [
          "E aí, o que você fez?",
          "“Atendi correndo e esqueci de ligar para um cliente antigo. Perdi o pedido.”",
          "Curta. Ele está falando, e você só empurra de leve.",
        ],
        [
          "Isso acontece porque falta um processo de abertura. Vou te explicar como funciona um bom.",
          "“Entendi.” E voltou a ficar calado.",
          "Você tomou a palavra de quem começou a falar.",
        ],
        ["Quantos clientes você atende por dia?", "“Uns trinta.”", "Volta ao questionário."],
      ),
      decisao(
        "Ele perdeu um pedido. O que fazer depois disso?",
        [
          "Ficar uns segundos em silêncio e perguntar: “acontece muito?”.",
          "“Toda semana. E esse era dos grandes.”",
          "O silêncio dá espaço. Quem fala pouco precisa dele.",
        ],
        [
          "Dizer logo que o seu serviço evita isso, com alerta automático para nunca mais esquecer ninguém.",
          "“Legal.”",
          "Ele ia contar mais, e você preencheu o espaço.",
        ],
        [
          "Fazer uma piada para aliviar.",
          "Ele sorriu de leve.",
          "Diminui algo que incomodou de verdade.",
        ],
      ),
    ],
    "Quem respondia “normal” contou o problema inteiro, porque teve espaço.",
  ),
  situacao(
    "quer-saber-tudo-tecnico",
    "Quer todos os detalhes técnicos",
    "Reunião",
    "vendas-challenger-adaptar",
    "O responsável pela tecnologia entrou na reunião e faz uma pergunta técnica atrás da outra. A diretora começou a olhar para os lados.",
    [
      decisao(
        "O que fazer com a pergunta dele?",
        [
          "Boa pergunta. Respondo em uma frase agora e marco meia hora só com você e o nosso técnico. Pode ser?",
          "“Pode, prefiro assim.”",
          "Leva a sério e protege o tempo da diretora.",
        ],
        [
          "Responder a todas, uma por uma, com o máximo de detalhe, para mostrar que você domina o assunto. Assim ele confia.",
          "A diretora pediu licença e saiu.",
          "Você ganhou um e perdeu quem decide.",
        ],
        [
          "Isso a gente vê depois da assinatura.",
          "Ele cruzou os braços.",
          "Soa como fuga. Agora ele é contra.",
        ],
      ),
      decisao(
        "Como trazer a diretora de volta?",
        [
          "Para você, que quer abrir a unidade nova, o que muda é isto: as duas vão trabalhar com a mesma agenda.",
          "“É isso que eu preciso ver.”",
          "Fala do que ela quer, com palavras dela.",
        ],
        [
          "Diretora, a senhora está acompanhando ou quer que eu explique de novo desde o começo? Se preferir, eu mando um resumo depois.",
          "“Estou acompanhando.” Com cara fechada.",
          "Expõe a distração dela.",
        ],
        [
          "Continuar normalmente.",
          "Ela pegou o celular.",
          "Quem decide não está mais na conversa.",
        ],
      ),
      decisao(
        "Os dois estão atentos. Como fechar a reunião?",
        [
          "Quinta ele tira as dúvidas com o nosso técnico. Sexta nós três decidimos. Fica bom assim?",
          "“Fica. Sexta às 11h.”",
          "Cada um tem o seu passo, e existe uma data para decidir.",
        ],
        [
          "Vou mandar o manual técnico para ele e a proposta para a senhora, e aguardo o retorno de vocês.",
          "Duas semanas sem retorno.",
          "Dois arquivos e nenhum combinado.",
        ],
        [
          "E aí, o que acharam?",
          "“Vamos conversar internamente.”",
          "Pergunta aberta demais para o fim da reunião.",
        ],
      ),
    ],
    "O técnico virou apoio, e a diretora voltou para decidir.",
  ),
  situacao(
    "um-contra-na-sala",
    "Três na sala, e um é contra",
    "Reunião",
    "vendas-challenger-adaptar",
    "Dois sócios gostaram. O terceiro diz: “já vi isso não dar certo”. O clima pesa.",
    [
      decisao(
        "O que você faz?",
        [
          "O que você viu acontecer? Quero saber, porque pode valer aqui também.",
          "“Compraram um sistema, e ninguém usou. Dinheiro jogado fora.”",
          "Trata a experiência dele como informação, e não como ataque.",
        ],
        [
          "Olhar para os outros dois, que gostaram, e seguir a apresentação a partir daí.",
          "Ele passou a reunião balançando a cabeça.",
          "Ignorado, ele vai falar contra depois que você sair.",
        ],
        [
          "Com a gente é diferente, fica tranquilo.",
          "“Foi o que eles disseram.”",
          "Promessa vazia para quem já se queimou.",
        ],
      ),
      decisao(
        "Ninguém usou o sistema. Como responder?",
        [
          "O que faltou para a equipe usar? Alguém ensinou, alguém acompanhou?",
          "“Nada. Entregaram a senha e sumiram.”",
          "Ele mesmo mostra o que precisa ser diferente.",
        ],
        [
          "Então o problema foi da equipe de vocês, que não se dedicou o suficiente para aprender.",
          "“A equipe é ótima.” Os três fecharam a cara.",
          "Agora são três contra você.",
        ],
        [
          "O nosso é muito fácil de usar.",
          "“O outro também era.”",
          "Não fala do acompanhamento, que foi o que faltou.",
        ],
      ),
      decisao(
        "Entregaram a senha e sumiram. O que propor?",
        [
          "Duas pessoas usam por um mês, com alguém nosso toda semana. Você avalia se os outros entram. Topa ser esse avaliador?",
          "“Se for assim, eu topo.”",
          "Responde ao medo dele e dá a ele um papel.",
        ],
        [
          "Um desconto de vinte por cento para compensar a experiência ruim que vocês tiveram com o outro.",
          "“O problema não era o preço.”",
          "Resolve algo que ninguém reclamou.",
        ],
        [
          "Fazer uma votação entre os três agora.",
          "Dois a um, e ele ficou contra o projeto.",
          "Vence a votação e ganha um inimigo.",
        ],
      ),
    ],
    "Quem era contra virou quem acompanha, e a compra andou com os três.",
  ),
  situacao(
    "casal-discorda",
    "O casal discorda na sua frente",
    "Reunião",
    "vendas-closer-problema",
    "Os dois são donos de um restaurante. Ela quer mudar já. Ele diz que “não é hora de gastar”. Começam a discutir.",
    [
      decisao(
        "O que você fala?",
        [
          "Posso perguntar para cada um? O que precisa acontecer este ano para você achar que foi um bom ano?",
          "Ela: “ter um domingo livre”. Ele: “terminar sem dívida”.",
          "Tira os dois da briga e mostra o que cada um quer.",
        ],
        [
          "Concordar com ela, que já entendeu, e mostrar a ele por que esperar sai mais caro. Dois contra um costuma resolver.",
          "Ele se levantou para “ver uma coisa na cozinha”.",
          "Você entrou na briga do casal.",
        ],
        [
          "Vocês querem que eu volte outro dia?",
          "“Melhor.” E não voltaram a marcar.",
          "Foge da hora em que mais podia ajudar.",
        ],
      ),
      decisao(
        "Domingo livre e nenhuma dívida. Como juntar os dois?",
        [
          "Então precisa caber no caixa e tirar vocês da cozinha no domingo. Se não fizer as duas coisas, não serve. É isso?",
          "Os dois: “é isso”.",
          "Os dois pedidos viram uma condição só.",
        ],
        [
          "Então vamos começar pelo domingo, porque com vocês descansados o dinheiro vem depois.",
          "“Depois quando?”, disse ele.",
          "Escolheu um lado sem perceber.",
        ],
        [
          "São objetivos bem diferentes, hein?",
          "Eles se olharam de cara feia.",
          "Aumenta a distância entre os dois.",
        ],
      ),
      decisao(
        "Como apresentar o preço?",
        [
          "São R$ 700 por mês. Vamos ver juntos de onde sai, sem criar dívida? Se não couber, eu te falo para esperar.",
          "Ele pegou a caneta. “Vamos ver.”",
          "Trata o medo dele com a conta na mesa.",
        ],
        [
          "São R$ 700 por mês, menos do que vocês gastam com besteira sem nem perceber no fim do mês. É só cortar um pouco daqui e dali.",
          "“Que besteira?”, disseram os dois.",
          "Ofende os dois de uma vez.",
        ],
        [
          "Falar o preço só para ela depois.",
          "Ele descobriu e desfez tudo.",
          "Esconder de um dos donos acaba com a confiança.",
        ],
      ),
    ],
    "Os dois fizeram a conta juntos e decidiram pelo mesmo motivo.",
  ),
  situacao(
    "acha-que-e-so-anuncio",
    "Pede anúncio, mas o problema é outro",
    "Reunião",
    "vendas-challenger-ensinar",
    "A pessoa quer dobrar o anúncio. Antes da reunião, você mandou uma mensagem para a loja dela como cliente, e a resposta veio no dia seguinte.",
    [
      decisao(
        "Como contar o que você viu?",
        [
          "Antes do anúncio, posso te contar uma coisa? Escrevi para a loja ontem às 15h. Quando você acha que responderam?",
          "“Na hora, eu espero…”",
          "Um fato do negócio dela, contado de um jeito que faz pensar.",
        ],
        [
          "Vou falar a verdade: o seu atendimento é muito ruim, e nenhum anúncio do mundo resolve isso.",
          "“Como assim, ruim?”",
          "É verdade, mas vira ofensa.",
        ],
        [
          "Claro, vamos dobrar o anúncio.",
          "Veio o dobro de gente esperando resposta.",
          "Você sabia e não falou.",
        ],
      ),
      decisao(
        "Você mostra que levou um dia. Ela fica séria. O que dizer?",
        [
          "Quantas mensagens chegam num dia comum? E quantas viram venda?",
          "“Umas quarenta… e cinco viram.”",
          "Do fato ao número, com ela fazendo a conta.",
        ],
        [
          "Dá para resolver fácil. A gente tem um atendimento automático que responde na hora, dia e noite.",
          "“Quanto custa?”",
          "Ela ainda está digerindo, e a conversa virou preço.",
        ],
        [
          "Não fica assim, acontece com todo mundo.",
          "“Ainda bem.”",
          "Alivia e apaga o que você tinha mostrado.",
        ],
      ),
      decisao(
        "De quarenta, cinco viram venda. Qual o plano?",
        [
          "Primeiro a gente responde às quarenta. Se cinco virarem oito, aí vale dobrar o anúncio. Faz sentido?",
          "“Faz. Nunca tinham me falado isso.”",
          "Uma ordem lógica, que protege o dinheiro dela.",
        ],
        [
          "Dobrar o anúncio e arrumar o atendimento ao mesmo tempo, para ganhar tempo nas duas pontas. Assim você vende mais já.",
          "“E se eu não der conta?”",
          "Mais gente chegando antes de estar pronto.",
        ],
        [
          "Esquecer o anúncio de vez.",
          "“Mas eu preciso de cliente.”",
          "Vai ao outro extremo e nega o que ela quer.",
        ],
      ),
    ],
    "Ela contratou o que precisava, e não só o que pediu.",
  ),
  situacao(
    "negocio-sem-cliente",
    "O negócio ainda nem abriu",
    "Reunião",
    "vendas-closer-destino",
    "A pessoa vai abrir um estúdio de pilates em sessenta dias. Está animada e com medo. Não tem números, só planos.",
    [
      decisao(
        "O que perguntar para quem ainda não tem passado?",
        [
          "Como você imagina uma terça-feira do estúdio daqui a seis meses?",
          "“Cinco turmas, e eu dando só duas.”",
          "Sem números, o destino é o melhor começo.",
        ],
        [
          "Quanto você faturou no último mês e qual é o valor médio por aluno do estúdio?",
          "“Mas eu nem abri…”",
          "Mostra que você não ouviu o começo.",
        ],
        [
          "Você tem certeza de que quer abrir agora?",
          "“Agora fiquei com dúvida.”",
          "Planta medo em vez de ajudar.",
        ],
      ),
      decisao(
        "Cinco turmas. Como transformar isso em plano?",
        [
          "São quantas pessoas por turma? Então vamos ver quantas matrículas você precisa ter no dia da abertura.",
          "“Seis por turma… nossa, trinta.”",
          "O sonho vira um número com data.",
        ],
        [
          "Cinco turmas em seis meses é tranquilo, todo estúdio consegue, você vai ver só. É só divulgar bem no começo que enche sozinho.",
          "“Ah, que bom!”",
          "Você não sabe disso, e ela vai acreditar.",
        ],
        [
          "Começa com uma turma só.",
          "“Mas aí não paga o aluguel.”",
          "Conselho sem conhecer a conta dela.",
        ],
      ),
      decisao(
        "Trinta matrículas em sessenta dias. O que propor?",
        [
          "Três passos: uma lista de interessados, uma aula de teste antes de abrir e a matrícula ali. Começa por qual?",
          "“Pela lista. Já tenho uns vinte nomes.”",
          "Um caminho curto, e ela já dá o primeiro passo.",
        ],
        [
          "Garanto as trinta matrículas até o dia da abertura, pode anotar e cobrar de mim.",
          "“Garante mesmo? Por escrito?”",
          "Você não controla isso, e agora prometeu.",
        ],
        [
          "Melhor adiar a abertura.",
          "“O aluguel já está correndo.”",
          "Não conhece o contrato dela e tira o chão.",
        ],
      ),
    ],
    "O medo virou uma lista com vinte nomes e um plano de três passos.",
  ),
  situacao(
    "quer-para-ontem",
    "Quer tudo pronto em uma semana",
    "Ligação",
    "vendas-challenger-conduzir",
    "A pessoa tem um evento em sete dias e quer o serviço completo pronto até lá. Você sabe que leva um mês.",
    [
      decisao(
        "O que você responde?",
        [
          "O completo leva um mês, e em sete dias não fica bom. O que precisa estar pronto no evento, sem falta?",
          "“A página e um jeito de anotar os contatos.”",
          "Diz a verdade e procura o que é essencial.",
        ],
        [
          "Dá, sim! A gente vira a noite se precisar, mas entrega tudo no prazo que você pediu. Pode ficar totalmente tranquila.",
          "“Perfeito!” No sexto dia, você ligou pedindo mais tempo.",
          "Prometeu para agradar e vai falhar com ela no evento.",
        ],
        [
          "Em uma semana é impossível.",
          "“Então vou procurar quem faça.”",
          "Verdade pela metade. Uma parte era possível.",
        ],
      ),
      decisao(
        "Ela precisa da página e dos contatos. Como combinar?",
        [
          "Isso eu entrego na quinta. Você me manda as fotos até amanhã ao meio-dia? Sem elas, não consigo.",
          "“Mando hoje à noite.”",
          "Prazo claro dos dois lados.",
        ],
        [
          "Pode deixar comigo, que eu dou um jeito em tudo. Só confia e aproveita o evento. Se faltar alguma coisa, eu resolvo.",
          "Na quarta, faltavam as fotos.",
          "Não disse o que dependia dela.",
        ],
        [
          "Vou tentar, mas não garanto nada.",
          "“Como assim, tentar?”",
          "Ela precisa de um sim ou um não para planejar.",
        ],
      ),
      decisao(
        "E o restante do serviço?",
        [
          "Fica para depois do evento, com calma. Já marcamos a segunda-feira seguinte para começar?",
          "“Marca às 10h.”",
          "Separa a urgência do projeto e deixa a data.",
        ],
        [
          "Depois do evento a gente conversa sobre o resto, se você ainda quiser continuar. Sem compromisso nenhum.",
          "Depois do evento, ela esqueceu.",
          "O “se” e o “depois” soltam a venda.",
        ],
        [
          "Cobro o completo agora e entrego em partes.",
          "“Mas e se eu só quiser a página?”",
          "Força o pacote numa hora de aperto.",
        ],
      ),
    ],
    "O evento deu certo com o essencial, e o projeto começou na semana seguinte.",
  ),
  situacao(
    "quer-so-uma-parte",
    "Quer só uma parte do serviço",
    "WhatsApp",
    "vendas-sandler-dor",
    "A pessoa escreve: “não quero o pacote, só o logotipo”. Você trabalha com a marca inteira, mas também faz só o logotipo.",
    [
      decisao(
        "O que responder?",
        [
          "Faço, sim. Onde você vai usar esse logotipo primeiro?",
          "“Na fachada e no uniforme. Vou abrir a segunda loja.”",
          "Aceita e descobre o que existe por trás do pedido.",
        ],
        [
          "Só o logotipo não resolve nada. O certo é fazer a marca completa, senão fica tudo desencontrado.",
          "“Mas eu só quero o logotipo.”",
          "Contraria sem conhecer o caso.",
        ],
        ["Faço! São R$ 800.", "“Ok, vou comparar.”", "Virou um preço entre outros."],
      ),
      decisao(
        "Ela vai abrir a segunda loja. O que perguntar?",
        [
          "Que legal! E a primeira loja, vai ficar com a cara antiga ou muda junto?",
          "“Não tinha pensado nisso…”",
          "Uma pergunta honesta que abre algo que ela não viu.",
        ],
        [
          "Parabéns! Então com certeza você precisa do pacote completo, que inclui as duas lojas.",
          "“Lá vem…”",
          "Ela sente que a pergunta era uma isca.",
        ],
        [
          "Qual cor você prefere?",
          "“Azul.”",
          "Já começou o trabalho sem entender o que ele precisa resolver.",
        ],
      ),
      decisao(
        "Ela não tinha pensado. Como seguir?",
        [
          "Posso fazer só o logotipo, pensando já nas duas lojas. Se depois quiser mudar a primeira, fica pronto. Pode ser?",
          "“Boa! E quanto sairia mudar as duas?”",
          "Entrega o que ela pediu e deixa que ela puxe o resto.",
        ],
        [
          "Se fizer só o logotipo agora, depois vai sair bem mais caro para arrumar tudo.",
          "“Está me ameaçando?”",
          "Medo no lugar de ajuda.",
        ],
        [
          "Então pensa e me fala.",
          "Ela pensou e fez com outra pessoa.",
          "Deixou a dúvida sem ajuda.",
        ],
      ),
    ],
    "Ela mesma perguntou pelo trabalho maior, porque você respeitou o menor.",
  ),
  situacao(
    "comprou-e-voce-continua",
    "Ela já decidiu, e você continua falando",
    "Reunião",
    "vendas-sandler-solucao",
    "Você está no slide 9 de 20. A pessoa interrompe: “e quando a gente pode começar?”.",
    [
      decisao(
        "O que você faz?",
        [
          "Fechar os slides: “na segunda. O que te fez decidir?”.",
          "“A parte do acompanhamento toda semana.”",
          "Ouviu o sinal e parou de vender.",
        ],
        [
          "Que bom! Só deixa eu terminar de mostrar, que o mais interessante vem agora no final.",
          "“Ah… tá.” Ela esfriou.",
          "Ela disse sim, e você pediu que esperasse.",
        ],
        ["Calma, ainda nem falei o preço!", "“É caro, então?”", "Criou um medo que não existia."],
      ),
      decisao(
        "Ela gostou do acompanhamento. O que dizer antes do preço?",
        [
          "É o centro do trabalho. Toda sexta, meia hora comigo. Fica em R$ 900 por mês.",
          "“Certo. No boleto, pode ser?”",
          "Confirma o que ela valoriza e fala o preço com naturalidade.",
        ],
        [
          "Além do acompanhamento, tem também os relatórios, as artes, o suporte e o painel, olha só.",
          "“E eu preciso disso tudo?”",
          "Mais coisas, mais dúvidas.",
        ],
        [
          "Agora vem a parte chata: o valor.",
          "Ela ficou séria.",
          "Você mesmo avisou que o preço é ruim.",
        ],
      ),
      decisao(
        "Ela perguntou do boleto. Qual o próximo passo?",
        [
          "Pode. Te mando agora, e segunda às 9h a gente começa. Falta alguma coisa para você ficar tranquila?",
          "“Não, está ótimo.”",
          "Fecha com simplicidade e dá espaço para uma dúvida.",
        ],
        [
          "Pode, mas no cartão você ganha um mês, e no plano anual ganha dois. Qual prefere? O anual é o que mais compensa.",
          "“Deixa eu pensar então.”",
          "Ela tinha escolhido. Você reabriu a decisão.",
        ],
        [
          "Boleto? Você tem certeza mesmo?",
          "“Por quê, tem problema?”",
          "Põe dúvida no lugar do sim.",
        ],
      ),
    ],
    "O slide 10 nunca foi mostrado, e não fez falta.",
  ),
  situacao(
    "fazer-com-o-sobrinho",
    "“Meu sobrinho faz isso de graça”",
    "Reunião",
    "vendas-closer-passado",
    "Você explica o serviço, e a pessoa diz: “meu sobrinho mexe com isso, ele faz de graça”.",
    [
      decisao(
        "O que você responde?",
        [
          "Que bom ter alguém de confiança. Ele já fez alguma coisa para vocês? Como foi?",
          "“Fez umas artes. Depois entrou na faculdade e parou.”",
          "Respeita a família e descobre o que aconteceu.",
        ],
        [
          "O barato sai caro. Sobrinho não é profissional, e a imagem da sua empresa merece mais.",
          "“Ele é muito bom, viu?”",
          "Falou mal da família dela.",
        ],
        [
          "Se é de graça, não tenho como competir.",
          "“É, né?”",
          "Aceitou que os dois são a mesma coisa.",
        ],
      ),
      decisao(
        "Ele parou por causa da faculdade. E agora?",
        [
          "Quando ele parou, o que aconteceu com as redes de vocês?",
          "“Estão paradas desde março.”",
          "Mostra a consequência sem criticar ninguém.",
        ],
        [
          "Viu? É isso que acontece quando não se contrata alguém sério para cuidar do assunto.",
          "“Ele estava estudando.”",
          "É o “eu avisei”, e ela defende o sobrinho.",
        ],
        ["E o que ele estuda?", "“Direito.”", "Conversa boa, que não leva ao problema."],
      ),
      decisao(
        "Paradas desde março. O que propor?",
        [
          "Você não precisa escolher. A gente mantém toda semana, e ele participa quando puder. Isso ajudaria?",
          "“Ele ia gostar!”",
          "Resolve a falta de constância e mantém a família feliz.",
        ],
        [
          "Então deixa o sobrinho estudar em paz e assina com a gente ainda hoje.",
          "“Vou falar com ele primeiro.”",
          "Descarta alguém importante para ela.",
        ],
        ["Posso ensinar o seu sobrinho.", "“De graça?”", "Vira outro serviço, que ninguém pediu."],
      ),
    ],
    "O sobrinho virou parte da equipe, e as redes voltaram a andar.",
  ),
  situacao(
    "so-um-plano-b",
    "Já tem fornecedor e quer só comparar",
    "Reunião",
    "vendas-spin-problema",
    "A pessoa avisa: “já tenho quem faça, estou contente, só quero ter um plano B”.",
    [
      decisao(
        "Como começar?",
        [
          "Ótimo ter um plano B. O que eles fazem bem, que qualquer outro teria que manter?",
          "“Entregam no prazo. Nisso não tenho queixa.”",
          "Elogia o que funciona e ganha confiança para o resto.",
        ],
        [
          "Se estivesse contente mesmo, você não estaria aqui conversando comigo, não é verdade?",
          "“Estou só comparando.”",
          "Desmente a pessoa logo no começo.",
        ],
        [
          "Eu faço mais barato que eles.",
          "“Você nem sabe quanto eu pago.”",
          "Entra pelo preço, no escuro.",
        ],
      ),
      decisao(
        "Entregam no prazo. O que perguntar depois?",
        [
          "E se você pudesse mudar uma coisa neles, uma só, qual seria?",
          "“Que me avisassem quando o preço da matéria sobe. Só descubro na nota.”",
          "Abre espaço para o que incomoda, sem atacar ninguém.",
        ],
        [
          "E quais são os principais defeitos deles? Todo fornecedor tem algum problema grave.",
          "“Não vou falar mal deles.”",
          "Pede que ela critique quem atende bem.",
        ],
        [
          "Então o que eu estou fazendo aqui?",
          "Ela riu sem graça.",
          "Brincadeira que mostra irritação.",
        ],
      ),
      decisao(
        "Ela só descobre o aumento na nota. O que propor?",
        [
          "Quer testar com um item só? Você recebe o aviso de preço antes, e compara o atendimento na prática.",
          "“Um item só, eu topo.”",
          "Um passo pequeno, no ponto que incomoda.",
        ],
        [
          "Então troca tudo para a gente no mês que vem, e você nunca mais vai ter surpresa na nota. Eu cuido da mudança.",
          "“Não, trocar tudo é arriscado.”",
          "Pede demais para quem está contente.",
        ],
        [
          "Fala com eles sobre isso.",
          "“Vou falar.”",
          "Bom conselho, mas ela veio buscar um plano B.",
        ],
      ),
    ],
    "O plano B começou com um item, e ela pôde comparar de verdade.",
  ),
];
