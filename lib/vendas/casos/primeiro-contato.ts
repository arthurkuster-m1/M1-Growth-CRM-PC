/** Situações do primeiro contato até a reunião. Texto escrito para o app, sem cliente real. */
import type { Situacao } from "../situacoes";
import { decisao, situacao } from "./pecas";

export const PRIMEIRO_CONTATO: readonly Situacao[] = [
  situacao(
    "so-quer-o-preco",
    "“Só me fala o preço”",
    "WhatsApp",
    "vendas-sandler-dinheiro",
    "A pessoa pergunta o preço. Você faz uma pergunta, e ela responde: “só me fala o preço, por favor”.",
    [
      decisao(
        "O que você responde?",
        [
          "Claro! Fica entre R$ 500 e R$ 900 por mês. O que muda é o tamanho da equipe. Quantos vocês são?",
          "“Somos quatro.”",
          "Respeita o pedido e faz uma pergunta que tem a ver com o preço.",
        ],
        [
          "Eu preciso entender o seu caso antes de falar qualquer valor. É assim que a gente trabalha. Me conta um pouco?",
          "“Então deixa.”",
          "Ela pediu duas vezes. Negar de novo parece que você esconde algo.",
        ],
        [
          "R$ 900.",
          "“Obrigada.” E não escreveu mais.",
          "Um número solto, no valor mais alto, sem ela saber o que recebe.",
        ],
      ),
      decisao(
        "São quatro pessoas. O que dizer agora?",
        [
          "Com quatro, fica em R$ 600. O que está te fazendo procurar isso agora?",
          "“A gente perde muito tempo passando recado.”",
          "Fecha a pergunta do preço e abre a do motivo.",
        ],
        [
          "Com quatro, fica em R$ 600. Posso mandar o contrato para você assinar ainda hoje?",
          "“Calma, só estou vendo valores.”",
          "Do preço ao contrato, sem saber o que ela precisa.",
        ],
        [
          "Entendi. E qual é o faturamento de vocês?",
          "“Por que você quer saber isso?”",
          "Pergunta pesada para quem acabou de chegar, e o preço ficou sem resposta.",
        ],
      ),
      decisao(
        "Ela contou o problema dos recados. Qual o próximo passo?",
        [
          "Isso eu consigo te mostrar em dez minutos, com um dia de vocês como exemplo. Hoje às 17h ou amanhã às 9h?",
          "“Amanhã às 9h.”",
          "Um passo pequeno, ligado ao que ela contou.",
        ],
        [
          "Então é exatamente do nosso sistema que você precisa. Vou te mandar o link para conhecer tudo com calma. É só clicar.",
          "“Tá, vou olhar.”",
          "O link faz o trabalho que era da conversa.",
        ],
        [
          "Recado perdido é falta de organização.",
          "Ela visualizou e não respondeu.",
          "Julga em vez de ajudar.",
        ],
      ),
    ],
    "A conversa começou no preço e terminou com um horário marcado.",
  ),
  situacao(
    "pediu-proposta-por-email",
    "Quer a proposta por e-mail, sem conversar",
    "WhatsApp",
    "vendas-challenger-conduzir",
    "Uma empresa escreve: “me manda uma proposta por e-mail, que a gente analisa”. Você não sabe nada do caso.",
    [
      decisao(
        "O que você responde?",
        [
          "Mando sim. Para ela servir para vocês, preciso de três respostas. Posso perguntar por aqui mesmo?",
          "“Pode.”",
          "Aceita o pedido e mostra o que a empresa ganha respondendo.",
        ],
        [
          "Mando ainda hoje! Qual é o e-mail?",
          "“contato@…” E o silêncio.",
          "A proposta vai sair no chute e virar só um preço na pilha.",
        ],
        [
          "Não fazemos proposta sem uma reunião de uma hora com quem decide. Quando vocês podem?",
          "“Então vamos ver com outra empresa.”",
          "Uma regra dura para quem ainda nem conhece você.",
        ],
      ),
      decisao(
        "Quais três perguntas valem mais?",
        [
          "O que vocês querem resolver, até quando, e quem vai analisar a proposta comigo?",
          "“Queremos trocar o fornecedor até março. Quem analisa é a diretora.”",
          "O problema, o prazo e a decisão. Com isso, dá para propor.",
        ],
        [
          "Qual é o CNPJ, o endereço completo e a razão social da empresa para eu preencher o cadastro?",
          "Ela mandou os dados e nada mais.",
          "Preenche o cadastro, mas não ajuda a proposta.",
        ],
        [
          "Quanto vocês pagam hoje e quem é o fornecedor?",
          "“Isso a gente não pode passar.”",
          "São perguntas delicadas demais para começar.",
        ],
      ),
      decisao(
        "A proposta ficou pronta. Como entregar?",
        [
          "Ficou pronta. Prefiro passar por ela com a diretora em 15 minutos, e no fim já fica com vocês. Quinta às 11h?",
          "“Pode ser, vou avisá-la.”",
          "Quem decide ouve de você, e a dúvida aparece na hora.",
        ],
        [
          "Mandar por e-mail com o assunto “Proposta” e esperar.",
          "Uma semana depois, ninguém abriu.",
          "Sem data, a proposta fica esquecida.",
        ],
        [
          "Mandar por e-mail e ligar uma hora depois para saber se já decidiram.",
          "“A gente nem abriu ainda.”",
          "A pressa é sua, e incomoda.",
        ],
      ),
    ],
    "A diretora viu a proposta com você e fez as perguntas na hora.",
  ),
  situacao(
    "chegou-de-um-anuncio",
    "Clicou no anúncio e não lembra",
    "WhatsApp",
    "vendas-closer-motivo",
    "Chegou uma mensagem pronta do anúncio: “tenho interesse e quero mais informações”. Você respondeu, e a pessoa disse: “nem lembro o que era”.",
    [
      decisao(
        "O que você escreve?",
        [
          "Acontece! Era sobre encher a agenda nos dias parados. Isso acontece aí ou hoje está tudo cheio?",
          "“Segunda é um deserto.”",
          "Lembra em uma frase e já pergunta algo fácil sobre ela.",
        ],
        [
          "Era sobre os nossos serviços de marketing completo, com planejamento, criação, anúncios e relatórios.",
          "“Ah, tá. Agora não.”",
          "Fala de você para alguém que nem lembrava de você.",
        ],
        [
          "Você clicou no nosso anúncio ontem, às 21h14.",
          "“Credo, vocês sabem até a hora?”",
          "Está certo e assusta.",
        ],
      ),
      decisao(
        "“Segunda é um deserto.” Como seguir?",
        [
          "Num sábado bom, quantos atendimentos vocês fazem? E na segunda?",
          "“Sábado uns vinte. Segunda, três.”",
          "Dois números simples que mostram a diferença.",
        ],
        [
          "Segunda é ruim para todo mundo do seu ramo, não se preocupe com isso.",
          "“É, né?” E a conversa morreu.",
          "Consolou e tirou o motivo de continuar.",
        ],
        [
          "Faz uma promoção de segunda!",
          "“Já fiz.”",
          "Conselho rápido, sem saber o que ela tentou.",
        ],
      ),
      decisao(
        "Vinte contra três. Qual o próximo passo?",
        [
          "Posso te mostrar como outros enchem a segunda. Quinze minutos amanhã, 9h ou 14h?",
          "“14h.”",
          "Curto, ligado ao que ela contou e com escolha de horário.",
        ],
        [
          "São dezessete lugares vazios toda segunda! Você está deixando muito dinheiro na mesa, sabia disso?",
          "“Eu sei, obrigada.”",
          "Joga o número na cara dela e não propõe nada.",
        ],
        [
          "Se quiser saber mais, estou por aqui.",
          "“Tá bom!” Fim.",
          "O interesse nasceu agora, e você largou.",
        ],
      ),
    ],
    "Quem não lembrava do anúncio marcou uma conversa, porque a conversa virou sobre ela.",
  ),
  situacao(
    "comentou-no-story",
    "Respondeu ao seu story",
    "WhatsApp",
    "vendas-spin-situacao",
    "Você postou uma dica, e uma pessoa que tem uma loja respondeu: “preciso disso kkk”.",
    [
      decisao(
        "Como responder?",
        [
          "Kkk é mais comum do que parece! Aí na loja acontece em qual parte do dia?",
          "“Na hora do almoço vira uma bagunça.”",
          "Acompanha o tom e faz uma pergunta leve.",
        ],
        [
          "Que bom que gostou! Temos três planos, e hoje o primeiro está com uma condição especial.",
          "Ela só curtiu a mensagem.",
          "Ela brincou, e você tentou vender.",
        ],
        ["Kkk", "E a conversa acabou ali.", "Simpático, mas perdeu a porta aberta."],
      ),
      decisao(
        "Ela falou da bagunça no almoço. E agora?",
        [
          "Bagunça como? Fila, gente sem resposta ou a equipe em pausa?",
          "“Tudo! Tem dia que a pessoa desiste e vai embora.”",
          "Ajuda a explicar e chega ao que importa: gente indo embora.",
        ],
        [
          "Coloca mais uma pessoa nesse horário e faz uma escala de almoço por turno, que resolve.",
          "“Boa ideia, valeu!”",
          "Você deu a resposta sem saber o caso, e a conversa acabou.",
        ],
        [
          "Entendi. Você é a dona ou só trabalha aí?",
          "“Sou a dona…”",
          "O “só trabalha aí” diminui, e a pergunta não ajuda.",
        ],
      ),
      decisao(
        "Tem gente que desiste e vai embora. Como continuar?",
        [
          "Isso acontece quantas vezes por semana? Se quiser, te ligo cinco minutos e a gente faz essa conta.",
          "“Pode ligar depois das 15h.”",
          "Mostra que existe um tamanho e convida para um passo leve.",
        ],
        [
          "Então você precisa do nosso serviço com urgência!",
          "“Vou pensar.”",
          "A urgência é sua. Ela ainda não fez a conta.",
        ],
        [
          "Que pena! Vou postar mais dicas sobre isso nos próximos dias, fica de olho no perfil.",
          "“Vou ver!”",
          "Ela já levantou a mão, e você mandou de volta para a plateia.",
        ],
      ),
    ],
    "Uma brincadeira no story virou uma ligação com hora marcada.",
  ),
  situacao(
    "audio-de-quatro-minutos",
    "Mandou um áudio de quatro minutos",
    "WhatsApp",
    "vendas-closer-problema",
    "A pessoa mandou um áudio enorme contando tudo: a reforma, a equipe, o movimento e, no fim, que os clientes somem depois da primeira compra.",
    [
      decisao(
        "Qual a melhor resposta?",
        [
          "Ouvi tudo. O que mais me chamou a atenção: o cliente compra uma vez e não volta. É isso que mais pesa?",
          "“É! Você entendeu certinho.”",
          "Prova que ouviu e acha o principal no meio de tudo.",
        ],
        [
          "Uau, quanta coisa! Me explica melhor por escrito, em tópicos, para eu conseguir te ajudar direito? Fica melhor.",
          "“Depois eu escrevo.” Não escreveu.",
          "Ela já explicou. Você pediu que fizesse tudo de novo.",
        ],
        [
          "Show! Temos solução para tudo isso.",
          "“Tudo o quê?”",
          "Resposta pronta. Ela percebe que você não ouviu.",
        ],
      ),
      decisao(
        "Ela confirmou. O que perguntar?",
        [
          "Depois que a pessoa compra, vocês falam com ela de novo em algum momento?",
          "“Só se ela chamar.”",
          "Um fato simples que mostra onde o cliente se perde.",
        ],
        [
          "Por que você acha que os clientes não gostam de voltar na sua loja? É o preço ou é o atendimento?",
          "“Mas eles gostam!”",
          "Coloca uma culpa que ela não falou.",
        ],
        [
          "E a reforma, já terminou?",
          "Ela contou mais três minutos da reforma.",
          "Desvia do ponto que vocês tinham acabado de achar.",
        ],
      ),
      decisao(
        "Ninguém fala com quem já comprou. Como propor o próximo passo?",
        [
          "Separa dez clientes que compraram uma vez só. Amanhã às 10h a gente olha juntos o que dá para fazer?",
          "“Já vou separar!”",
          "Ela participa e chega na conversa com o próprio caso na mão.",
        ],
        [
          "Vou te mandar uma lista com quinze ideias para fazer o cliente voltar, e você escolhe por onde começar.",
          "“Nossa, quanta coisa.”",
          "Mais informação para quem já estava perdida.",
        ],
        [
          "Contrata a gente que a gente faz isso.",
          "“Quanto custa?”",
          "Pula para a compra, e a conversa vira só preço.",
        ],
      ),
    ],
    "Ela chegou no dia seguinte com a lista pronta, e a reunião começou no meio do caminho.",
  ),
  situacao(
    "domingo-a-noite",
    "Chamou domingo às dez da noite",
    "WhatsApp",
    "vendas-sandler-confianca",
    "Domingo, 22h. Uma pessoa interessada escreve um texto longo, contando que está cansada de tentar. Você só viu na segunda às 8h.",
    [
      decisao(
        "Como começar a resposta?",
        [
          "Bom dia! Li a sua mensagem inteira agora. Posso te fazer uma pergunta sobre o que você contou?",
          "“Bom dia! Pode.”",
          "Mostra que leu e retoma sem peso.",
        ],
        [
          "Bom dia! Nosso atendimento é de segunda a sexta, das 8h às 18h. Em que posso ajudar você hoje?",
          "“Ah… está escrito aí em cima.”",
          "Responde com uma regra e ignora o que ela escreveu.",
        ],
        [
          "Oi! Desculpa, desculpa mesmo a demora!!",
          "“Imagina.”",
          "Não houve demora. O começo virou sobre você.",
        ],
      ),
      decisao(
        "Qual pergunta fazer?",
        [
          "Você escreveu que cansou de tentar. O que aconteceu neste fim de semana que te fez me chamar?",
          "“Fui fechar o caixa e vi que trabalhei o mês inteiro para empatar.”",
          "Usa as palavras dela e descobre o que moveu a mensagem.",
        ],
        [
          "Você já conhece os nossos planos ou quer que eu explique como cada um funciona? São três, e todos têm suporte.",
          "“Ainda não conheço.”",
          "Ela falou de cansaço, e você respondeu com planos.",
        ],
        [
          "Você costuma trabalhar no domingo?",
          "“Às vezes.”",
          "Uma curiosidade que não leva a lugar nenhum.",
        ],
      ),
      decisao(
        "Ela contou que trabalhou para empatar. E agora?",
        [
          "Imagino como foi ver isso num domingo. Quer olhar esse caixa comigo hoje às 16h, sem compromisso?",
          "“Quero.”",
          "Acolhe e oferece algo útil e próximo.",
        ],
        [
          "Trabalhar para empatar é sinal de que a empresa não vai durar muito tempo desse jeito. Precisa agir rápido.",
          "“Nossa. Obrigada, hein.”",
          "Machuca quem veio pedir ajuda.",
        ],
        ["Vai dar tudo certo, confia!", "“Tomara.”", "Carinhoso, mas a conversa não anda."],
      ),
    ],
    "Ela aceitou a conversa porque se sentiu ouvida, e não atendida.",
  ),
  situacao(
    "secretaria-na-linha",
    "Quem atende não passa a ligação",
    "Ligação",
    "vendas-sandler-decisao",
    "Você liga para uma clínica e quer falar com a dona. A pessoa da recepção pergunta: “qual o assunto?”.",
    [
      decisao(
        "O que você diz?",
        [
          "É sobre as faltas de paciente. Talvez você saiba melhor que ela: isso acontece muito aí?",
          "“Nossa, todo dia. Sou eu que remarco.”",
          "Diz a verdade e trata quem atende como alguém que sabe.",
        ],
        [
          "É um assunto particular. Pode só me passar para ela, por favor? Ela já sabe do que se trata.",
          "“Ela não me avisou nada.”",
          "É mentira, e quem atende percebe.",
        ],
        [
          "É para oferecer um serviço.",
          "“No momento não temos interesse.”",
          "Honesto, mas não dá nenhum motivo para seguir.",
        ],
      ),
      decisao(
        "Ela contou que remarca todo dia. Como continuar?",
        [
          "Que trabalho! Quanto tempo do seu dia vai nisso?",
          "“Umas duas horas. É um inferno.”",
          "Mostra que o problema também é dela, e ela vira sua aliada.",
        ],
        [
          "Então, é por isso que eu preciso muito falar com a dona. Ela está na clínica agora?",
          "“Está em atendimento.”",
          "Usou a resposta dela só para passar adiante.",
        ],
        [
          "Vocês deviam ter um sistema para isso.",
          "“Pois é.”",
          "Critica a clínica e encerra o assunto.",
        ],
      ),
      decisao(
        "Como chegar à dona?",
        [
          "Você me ajuda? Queria dez minutos com ela e com você, para tirar essas duas horas do seu dia.",
          "“Ela tem um espaço na quinta às 13h. Vou marcar.”",
          "Inclui quem ajudou e mostra o ganho dela.",
        ],
        [
          "Pode anotar o meu número e pedir para ela me ligar quando tiver um tempo? Diz que é importante e que eu fico aguardando.",
          "“Anotei.” A dona nunca ligou.",
          "Deixa o próximo passo na mão de quem não conhece você.",
        ],
        [
          "Me passa o celular dela?",
          "“Isso eu não posso.”",
          "Coloca a pessoa em uma situação ruim.",
        ],
      ),
    ],
    "A recepção marcou a reunião, e a dona chegou sabendo do problema.",
  ),
  situacao(
    "me-manda-no-whatsapp",
    "“Me manda no WhatsApp que eu vejo”",
    "Ligação",
    "vendas-sandler-combinado",
    "Você ligou, falou por um minuto, e a pessoa diz: “me manda no WhatsApp que eu vejo”.",
    [
      decisao(
        "O que você responde?",
        [
          "Mando. Para eu mandar só o que interessa: hoje o que mais te atrapalha, chegar cliente ou atender?",
          "“Atender. Chega e a gente não dá conta.”",
          "Aceita e, com uma pergunta rápida, descobre o que mandar.",
        ],
        [
          "Mas é tão rápido! Me dá só mais três minutinhos que eu te explico tudo. Prometo que você não vai se arrepender.",
          "“Estou ocupada agora.”",
          "Ela pediu para parar, e você insistiu.",
        ],
        [
          "Mando sim, valeu!",
          "Você mandou. Ela não abriu.",
          "Um arquivo qualquer, para alguém que queria desligar.",
        ],
      ),
      decisao(
        "O que mandar?",
        [
          "Uma mensagem curta: “você disse que chega cliente e não dá conta. É isto que a gente faz nesses casos”, com um exemplo.",
          "“Interessante. Como funciona?”",
          "Lembra a conversa e cabe na tela do celular.",
        ],
        [
          "O PDF completo da empresa, com a história, os serviços, os clientes atendidos e os prêmios.",
          "Dois risquinhos azuis, e nada.",
          "É sobre você, e ela não pediu isso.",
        ],
        [
          "Um áudio de três minutos explicando.",
          "Ela não ouviu.",
          "Ela não tinha tempo nem para a ligação.",
        ],
      ),
      decisao(
        "Ela perguntou como funciona. E agora?",
        [
          "Em três passos, e o primeiro já tira metade das mensagens da sua mão. Te mostro em dez minutos hoje às 18h?",
          "“Às 18h dá.”",
          "Responde um pouco, desperta interesse e marca.",
        ],
        [
          "É melhor a gente marcar uma reunião para eu explicar com calma tudo o que envolve. Pode ser na semana que vem, no nosso escritório?",
          "“Então deixa para outro dia.”",
          "Não respondeu nada e ainda pareceu demorado.",
        ],
        ["Você leu o que eu mandei?", "“Li por cima.”", "Cobra em vez de aproveitar o interesse."],
      ),
    ],
    "O “me manda no WhatsApp” virou uma conversa com hora marcada.",
  ),
  situacao(
    "conheceu-num-evento",
    "Vocês se conheceram ontem num evento",
    "WhatsApp",
    "vendas-sandler-confianca",
    "Ontem, num evento, você conversou cinco minutos com o dono de uma transportadora. Ele comentou que perde motorista toda hora. Trocaram contato.",
    [
      decisao(
        "Qual a primeira mensagem?",
        [
          "Oi! É da conversa de ontem no café. Fiquei pensando no que você falou dos motoristas. Como ficou a escala de hoje?",
          "“Faltou um, pra variar.”",
          "Lembra quem você é e o que ele contou.",
        ],
        [
          "Foi um prazer te conhecer! Segue o nosso site, as redes sociais e o catálogo de serviços completo. Qualquer coisa, é só chamar!",
          "“Valeu!”",
          "É a mesma mensagem que ele recebeu de outras dez pessoas.",
        ],
        ["Oi, tudo bem?", "“Tudo, quem é?”", "Ele conheceu muita gente ontem."],
      ),
      decisao(
        "“Faltou um, pra variar.” O que dizer?",
        [
          "Quando falta, quem cobre?",
          "“Eu mesmo. Dirigi hoje de manhã.”",
          "Uma pergunta curta que mostra o tamanho do incômodo.",
        ],
        [
          "A gente tem um programa que resolve exatamente a falta de motorista, e em pouco tempo.",
          "“Hum. Depois me fala.”",
          "Ofereceu antes de entender.",
        ],
        [
          "Está difícil para todo mundo achar motorista hoje em dia, viu? Ninguém mais quer trabalhar.",
          "“Nem me fala.”",
          "Vira conversa de elevador.",
        ],
      ),
      decisao(
        "O dono está dirigindo o próprio caminhão. Qual o próximo passo?",
        [
          "Você no volante, e quem cuida da empresa? Me dá vinte minutos na sexta, que eu quero entender isso melhor.",
          "“Sexta às 8h, antes da estrada.”",
          "Mostra a consequência com leveza e pede um passo claro.",
        ],
        [
          "Admiro quem coloca a mão na massa. É de gente assim que o país precisa.",
          "“Obrigado!”",
          "Elogia o problema.",
        ],
        ["Quer uma proposta?", "“De quê?”", "Ele não sabe o que você faria por ele."],
      ),
    ],
    "Uma conversa de café virou reunião, porque você lembrou do que ele contou.",
  ),
  situacao(
    "contato-de-seis-meses",
    "Conversaram há seis meses e parou",
    "WhatsApp",
    "vendas-closer-motivo",
    "Há seis meses, uma escola gostou da ideia, mas ficou para “depois das matrículas”. Ninguém falou mais nada.",
    [
      decisao(
        "Qual mensagem retoma melhor?",
        [
          "Oi! Lembrei de vocês: em junho, a preocupação era perder aluno no meio do ano. Como terminou?",
          "“Perdemos doze. Foi puxado.”",
          "Traz de volta o assunto dela, e não a sua proposta.",
        ],
        [
          "Oi! Passando para saber se vocês ainda têm interesse naquela proposta que eu enviei em junho.",
          "“No momento não, obrigada.”",
          "Uma pergunta que se responde com um não.",
        ],
        ["Oi, sumida!", "“Oi! Quem é?”", "Joga nela a culpa por um silêncio que foi dos dois."],
      ),
      decisao(
        "Perderam doze alunos. O que perguntar?",
        [
          "Puxa. Vocês conseguiram saber por que eles saíram?",
          "“De uns três, sim. Do resto, não.”",
          "Mostra interesse e revela o que a escola não sabe.",
        ],
        [
          "Se vocês tivessem fechado comigo em junho, isso não teria acontecido, pode ter certeza.",
          "“Não dá para saber, né?”",
          "É o “eu avisei”. Ninguém compra de quem fala isso.",
        ],
        [
          "E a proposta, posso atualizar?",
          "“Pode mandar.” Sem interesse nenhum.",
          "Voltou ao papel antes de falar do problema.",
        ],
      ),
      decisao(
        "Nove saíram sem ninguém saber o motivo. Como avançar?",
        [
          "As matrículas abrem em outubro. Quer descobrir o motivo desses nove antes disso? Terça às 10h?",
          "“Quero. Terça está ótimo.”",
          "Liga o problema a uma data que importa para a escola.",
        ],
        [
          "Vou deixar anotado aqui e te chamo de novo depois das matrículas, para não atrapalhar. Fica bom assim?",
          "“Combinado.” Mais seis meses.",
          "Repete o que já não funcionou.",
        ],
        [
          "Posso ligar para os nove?",
          "“Acho que não seria bom.”",
          "Vai longe demais sem combinar nada.",
        ],
      ),
    ],
    "A conversa voltou pelo problema, com uma data que fazia sentido para a escola.",
  ),
  situacao(
    "remarcou-tres-vezes",
    "Já remarcou três vezes",
    "WhatsApp",
    "vendas-challenger-conduzir",
    "A reunião ia ser terça, virou quinta, depois segunda. Hoje a pessoa escreve: “podemos passar para a semana que vem?”.",
    [
      decisao(
        "O que você responde?",
        [
          "Podemos. Só me diz com sinceridade: isso ainda é importante agora, ou é melhor voltar mais para a frente?",
          "“É importante, eu que estou enrolada.”",
          "Fala do que está acontecendo, com calma, e deixa a porta aberta.",
        ],
        [
          "Claro! Me fala o melhor dia para você que eu me ajusto, qualquer horário está bom.",
          "“Te aviso!” Não avisou.",
          "Mostra que o seu tempo não vale nada.",
        ],
        [
          "Assim fica difícil, né?",
          "“Desculpa…” E sumiu, com vergonha.",
          "É reclamação. Ela foge para não se explicar.",
        ],
      ),
      decisao(
        "Ela diz que está enrolada. Como ajudar?",
        [
          "Então vamos encurtar: quinze minutos, por telefone, no caminho do trabalho. Que horas você sai de casa?",
          "“Às 7h40.”",
          "Tira o obstáculo e cabe na vida dela.",
        ],
        [
          "Se você não tem tempo para uma reunião, imagina para cuidar desse problema depois. Às vezes é só questão de se organizar.",
          "“É, talvez não seja a hora mesmo.”",
          "Usa a falta de tempo contra ela.",
        ],
        [
          "Entendo. Vamos deixar em aberto então.",
          "“Isso, melhor.”",
          "Desistiu quando ela tinha dito que era importante.",
        ],
      ),
      decisao(
        "Combinado, 7h45 de amanhã. O que mandar hoje?",
        [
          "Amanhã às 7h45 eu te ligo. São só duas coisas: onde trava e se eu consigo ajudar. Até lá!",
          "“Até!”",
          "Confirma e mostra que vai ser curto.",
        ],
        [
          "Amanhã às 7h45, hein? Dessa vez não vale desmarcar, vou ficar esperando a sua ligação. Combinado?",
          "“Tá…”",
          "Lembra a falha dela e ainda deixa a ligação por conta dela.",
        ],
        [
          "Nada, para não incomodar.",
          "Às 7h45 ela não atendeu.",
          "Quem já esqueceu três vezes precisa de um lembrete.",
        ],
      ),
    ],
    "A conversa aconteceu no carro, em quinze minutos, e andou mais que as três remarcadas.",
  ),
  situacao(
    "cinco-minutos-do-dono",
    "“Você tem cinco minutos”",
    "Reunião",
    "vendas-sandler-solucao",
    "Você preparou uma hora. O dono entra e avisa: “tenho cinco minutos, manda”.",
    [
      decisao(
        "Como usar os cinco minutos?",
        [
          "Então só uma pergunta: o que precisa mudar aqui este ano para você dormir melhor?",
          "“Parar de depender de dois clientes grandes.”",
          "Em vez de correr, você descobre o que importa para ele.",
        ],
        [
          "Apresentar os slides o mais rápido que der, para ele ver pelo menos um pouco de cada parte.",
          "Ele olhou o celular no terceiro slide.",
          "Tudo passou, e nada ficou.",
        ],
        [
          "Dizer que em cinco minutos não dá.",
          "“Então fica para outro dia.”",
          "Perdeu os cinco minutos e a boa vontade.",
        ],
      ),
      decisao(
        "Ele depende de dois clientes grandes. Restam três minutos.",
        [
          "Se um deles sair amanhã, quanto tempo a empresa aguenta?",
          "Ele pensa. “Uns dois meses.”",
          "Uma pergunta séria, que ele mesmo responde.",
        ],
        [
          "Isso é muito perigoso. Já vi empresa quebrar por causa disso, e foi bem rápido.",
          "“Eu sei do risco.”",
          "Assusta com a história dos outros, e ele se fecha.",
        ],
        [
          "Então vamos fazer anúncio.",
          "“Já fizemos, não adiantou.”",
          "Solução de bolso, sem saber o que ele tentou.",
        ],
      ),
      decisao(
        "Um minuto. Como terminar?",
        [
          "Dois meses é pouco. Quero voltar com um plano para isso, em meia hora. Quinta ou sexta?",
          "“Sexta às 8h. E chego no horário.”",
          "Usa a resposta dele como motivo e sai com data.",
        ],
        [
          "Vou deixar a apresentação com você. Quando sobrar um tempo, dá uma olhada com calma. Está tudo lá.",
          "O arquivo nunca foi aberto.",
          "Tempo é justamente o que ele não tem.",
        ],
        [
          "Posso ficar só mais dez minutinhos?",
          "“Não, tenho que ir.”",
          "Quebra o combinado no melhor momento.",
        ],
      ),
    ],
    "Cinco minutos com a pergunta certa renderam meia hora com hora marcada.",
  ),
];
