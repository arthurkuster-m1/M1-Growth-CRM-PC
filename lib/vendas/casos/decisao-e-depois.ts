/** Situações da decisão e de depois da venda. Texto escrito para o app, sem cliente real. */
import type { Situacao } from "../situacoes";
import { decisao, situacao } from "./pecas";

export const DECISAO_E_DEPOIS: readonly Situacao[] = [
  situacao(
    "pede-garantia",
    "Quer garantia de resultado",
    "Reunião",
    "vendas-closer-duvidas",
    "A pessoa gostou e pergunta: “você me garante que vai dar resultado?”. O resultado depende de vocês dois.",
    [
      decisao(
        "O que você responde?",
        [
          "O resultado eu não posso garantir, porque depende também do atendimento de vocês. O que te preocupa mais?",
          "“Pagar seis meses e só depois ver que não andou.”",
          "Diz a verdade e chega ao medo por trás da pergunta.",
        ],
        [
          "Garanto! Trabalho com isso há anos e nunca tive um cliente que ficou sem resultado. Pode assinar sem medo nenhum.",
          "“Coloca no contrato?”",
          "Promessa que você não controla. Agora vai ter que voltar atrás.",
        ],
        [
          "Ninguém garante isso, não existe.",
          "“Ah. Então é na sorte?”",
          "É verdade, mas deixa a pessoa sozinha com o medo.",
        ],
      ),
      decisao(
        "O medo é descobrir tarde. Como tratar?",
        [
          "Todo mês a gente olha três números juntos. No segundo, já dá para ver se está andando. Quais três importam para você?",
          "“Mensagens, visitas e vendas.”",
          "Ela não vai descobrir tarde, porque vai acompanhar.",
        ],
        [
          "Pode ficar tranquila, que seis meses passam rápido, e no fim você vai ver a diferença.",
          "“É disso que eu tenho medo.”",
          "Repete exatamente o que a assusta.",
        ],
        [
          "Posso fazer por três meses, então.",
          "“E em três meses dá resultado?”",
          "Mudou o prazo, e o medo continua igual.",
        ],
      ),
      decisao(
        "Ela escolheu os três números. O que fica combinado por escrito?",
        [
          "O que nós fazemos, o que vocês fazem, os três números e o dia de olhar cada um.",
          "“Assim eu fico segura.”",
          "Clareza no lugar da garantia que ninguém pode dar.",
        ],
        [
          "Uma frase dizendo que faremos o possível para alcançar o melhor resultado para a empresa.",
          "“Isso não quer dizer nada, né?”",
          "É vaga, e ela percebe.",
        ],
        [
          "Nada. Fica na confiança entre a gente.",
          "“Prefiro por escrito.”",
          "Quem tem medo precisa de algo para reler.",
        ],
      ),
    ],
    "Ela não ganhou uma garantia, ganhou um jeito de acompanhar, e foi isso que a fez decidir.",
  ),
  situacao(
    "teste-de-graca",
    "Pede um mês de graça para testar",
    "WhatsApp",
    "vendas-challenger-conduzir",
    "Depois da reunião, chega a mensagem: “faz um mês de graça? Se der certo, a gente fecha”.",
    [
      decisao(
        "O que você responde?",
        [
          "Entendo querer testar antes. O que você precisaria ver nesse mês para ter certeza?",
          "“Se a minha equipe vai usar mesmo.”",
          "Antes do sim ou do não, descobre o que o teste resolveria.",
        ],
        [
          "Fechado! Um mês grátis, e tenho certeza de que você vai querer continuar com a gente.",
          "No fim do mês, “a gente ainda não usou direito”.",
          "De graça, ninguém se dedica.",
        ],
        [
          "Não trabalho de graça.",
          "“Nossa, calma.”",
          "É justo, mas do jeito que foi dito fecha a porta.",
        ],
      ),
      decisao(
        "A dúvida é se a equipe usa. O que propor?",
        [
          "Duas pessoas da sua equipe testam hoje comigo, por meia hora, no caso de vocês. Aí você vê a reação.",
          "“Hoje às 16h?”",
          "Responde à dúvida real sem dar um mês de trabalho.",
        ],
        [
          "Cinquenta por cento no primeiro mês. Assim fica bom para você e também para mim. Depois do primeiro mês, volta ao preço normal.",
          "“E a equipe?”",
          "A dúvida não era o preço.",
        ],
        [
          "A equipe usa, é só você mandar.",
          "“Você não conhece eles.”",
          "Ignora justamente o que ela teme.",
        ],
      ),
      decisao(
        "As duas pessoas gostaram. Como fechar?",
        [
          "Elas já saíram usando. Começa este mês, e em trinta dias a gente vê juntos quem está usando. Pode ser?",
          "“Pode. Me manda o contrato.”",
          "O teste aconteceu, e o acompanhamento segue.",
        ],
        [
          "Agora que você viu que funciona, não tem mais desculpa para não fechar comigo, hein? Vamos assinar hoje mesmo?",
          "“Não era desculpa.”",
          "Trata a dúvida dela como enrolação.",
        ],
        [
          "Pensa com calma e me avisa.",
          "Ela pensou por três semanas.",
          "Largou no melhor momento.",
        ],
      ),
    ],
    "O mês de graça virou meia hora de teste, e a equipe ajudou a decidir.",
  ),
  situacao(
    "nao-tem-dinheiro",
    "Não tem mesmo o dinheiro agora",
    "Ligação",
    "vendas-sandler-dinheiro",
    "A pessoa quer muito, mas fala com sinceridade: “perdi um cliente grande este mês, não tenho esse valor”.",
    [
      decisao(
        "O que você responde?",
        [
          "Que bom que você me contou. Então não é hora de assumir isso. O que está mais apertado agora?",
          "“Preciso repor esse cliente até o fim do mês.”",
          "Acredita nela e olha para o que importa primeiro.",
        ],
        [
          "É justamente agora que você precisa investir! Quem para na crise fica para trás. Você vai se arrepender depois.",
          "“Com que dinheiro?”",
          "Empurra alguém para um risco que você não vai pagar.",
        ],
        [
          "Dá para parcelar em doze vezes no cartão.",
          "“Mais uma parcela, não.”",
          "Ela falou de falta de dinheiro, e você ofereceu dívida.",
        ],
      ),
      decisao(
        "Ela precisa repor o cliente. Como ajudar sem vender?",
        [
          "Liga hoje para cinco clientes antigos que pararam. Quer que eu te mande a mensagem que eu usaria?",
          "“Quero! Nem pensei neles.”",
          "Uma ajuda pequena, que ela consegue fazer sem gastar.",
        ],
        [
          "Faz um empréstimo só para passar esse mês, e quando o serviço der retorno você quita. Muita gente faz assim.",
          "“Não vou fazer isso.”",
          "Coloca a pessoa em risco para salvar a sua venda.",
        ],
        ["Boa sorte! Vai dar certo.", "“Obrigada.”", "Gentil, mas não deixa nada com ela."],
      ),
      decisao(
        "Como deixar a porta aberta?",
        [
          "Te ligo no dia 5 para saber como foi com os cinco. Se o caixa respirar, a gente conversa. Pode ser?",
          "“Pode. E obrigada, viu?”",
          "Tem data, tem interesse de verdade e nenhuma pressão.",
        ],
        [
          "Quando você tiver o dinheiro, me procura. Vou tentar segurar esse valor até lá. Mas não demora muito, combinado?",
          "Ela ficou com vergonha de procurar.",
          "Lembra a falta de dinheiro e deixa o passo com ela.",
        ],
        [
          "Te mando a proposta para você ir vendo.",
          "Ela nem abriu.",
          "Uma conta que ela não pode pagar, na caixa de entrada.",
        ],
      ),
    ],
    "Dois dos cinco voltaram, e ela lembrou de quem ajudou quando não podia comprar.",
  ),
  situacao(
    "paga-so-com-resultado",
    "Quer pagar só se der resultado",
    "Reunião",
    "vendas-challenger-conduzir",
    "A pessoa propõe: “eu te pago uma parte do que vender. Se não vender, não pago nada”.",
    [
      decisao(
        "O que você responde?",
        [
          "Entendo a ideia: você quer que eu ganhe junto. O que te fez pensar nesse formato?",
          "“Da outra vez paguei, e a pessoa nem se esforçou.”",
          "Antes de aceitar ou negar, descobre o que ela quer proteger.",
        ],
        [
          "Aceito! Eu confio tanto no meu trabalho que nem me preocupo em receber agora. Pode confiar.",
          "Três meses depois, ela não atendia as mensagens de quem chegava.",
          "O resultado dependia dela também, e só você corria o risco.",
        ],
        ["Isso não existe no nosso mercado.", "“Existe, sim.”", "Vira discussão sobre o mercado."],
      ),
      decisao(
        "Ela tem medo de alguém que não se esforça. Como responder?",
        [
          "Faz sentido. Toda semana você recebe o que foi feito. Se eu não entregar, você para. Isso te protege?",
          "“Protege mais do que porcentagem.”",
          "Trata o medo com algo que ela pode conferir.",
        ],
        [
          "Eu me esforço, sim, pode perguntar para qualquer um dos meus clientes que eles confirmam. Eu sou diferente.",
          "“Todo mundo fala isso.”",
          "É a sua palavra, sem nada que ela possa ver.",
        ],
        [
          "Mas você também precisa se esforçar.",
          "“Eu me esforço!”",
          "É verdade, mas soa como acusação.",
        ],
      ),
      decisao(
        "Ela aceitou o valor fixo. Falta deixar claro o quê?",
        [
          "O que depende de vocês: responder em até uma hora e me contar quem fechou. Topa?",
          "“Topo. Vou colocar uma pessoa nisso.”",
          "Mostra que o resultado é feito a dois.",
        ],
        [
          "Que, se não der resultado, a culpa não é minha, porque eu fiz tudo o que combinei.",
          "“Já está se defendendo?”",
          "Começa a parceria com uma desculpa pronta.",
        ],
        [
          "Nada, o importante é que fechou.",
          "No segundo mês, cada um achava que era o outro.",
          "Sem combinar, os dois se frustram.",
        ],
      ),
    ],
    "Ela queria segurança, e não porcentagem. O valor fixo ficou, com o trabalho à vista.",
  ),
  situacao(
    "sumiu-depois-da-proposta",
    "Recebeu a proposta e sumiu",
    "WhatsApp",
    "vendas-sandler-combinado",
    "Faz dez dias que a proposta foi enviada. A pessoa tinha gostado. Você já perguntou uma vez se ela viu, e nada.",
    [
      decisao(
        "Qual a próxima mensagem?",
        [
          "Oi! Vi que abriu inscrição para a feira de março, a que você quer ir. Ainda dá tempo de ficar pronto. Continua no plano?",
          "“Oi! Continuo, só travei numa parte da proposta.”",
          "Traz uma novidade útil para ela, e não uma cobrança.",
        ],
        [
          "Oi, tudo bem? Só passando de novo para saber se você já conseguiu dar uma olhada na proposta.",
          "Visualizada, sem resposta.",
          "É a mesma mensagem que já não funcionou.",
        ],
        [
          "Vou entender o silêncio como um não.",
          "“Nossa, desculpa. É que…” E parou.",
          "Soa como mágoa.",
        ],
      ),
      decisao(
        "Ela travou numa parte. O que dizer?",
        [
          "Qual parte? Às vezes fui eu que escrevi mal.",
          "“A do contrato de doze meses. Achei muito.”",
          "Tira o peso dela e chega direto ao ponto.",
        ],
        [
          "Por que você não me falou antes? A gente teria resolvido isso em cinco minutos, no dia.",
          "“É, desculpa.”",
          "Dá bronca em quem acabou de voltar.",
        ],
        ["A proposta está bem explicada na página 3.", "“Eu li.”", "Diz que o problema é ela."],
      ),
      decisao(
        "Doze meses parecem muito. Você pode fazer seis. Como oferecer?",
        [
          "Dá para fazer seis, no mesmo valor por mês. O que os doze trazem a mais é a revisão no fim. Qual te deixa tranquila?",
          "“Seis. Assim eu fecho hoje.”",
          "Mostra as duas opções com honestidade.",
        ],
        [
          "Os doze meses são o mínimo para funcionar… mas, se você fechar agora, eu abro uma exceção.",
          "“Se é o mínimo, como vai funcionar em seis?”",
          "Contradiz a si mesmo e perde a confiança.",
        ],
        [
          "Pode ser o prazo que você quiser.",
          "“Um mês, então?”",
          "Sem limite, a proposta perde o sentido.",
        ],
      ),
    ],
    "O sumiço tinha um motivo simples, e ele apareceu quando você parou de cobrar.",
  ),
  situacao(
    "medo-de-trocar",
    "Gostou, mas trocar dá trabalho",
    "Reunião",
    "vendas-spin-implicacao",
    "O escritório usa o mesmo sistema há oito anos. A dona diz: “o seu é melhor, mas só de pensar em trocar já canso”.",
    [
      decisao(
        "O que você responde?",
        [
          "Imagino, oito anos é muito tempo. Qual parte da troca mais te cansa só de pensar?",
          "“Passar todos os clientes. São mais de mil.”",
          "Separa um medo grande em uma parte concreta.",
        ],
        [
          "Trocar é facílimo! Em dois dias está tudo funcionando, e você nem vai sentir a mudança.",
          "“Já ouvi isso antes.”",
          "Diminui a preocupação, e ela não acredita.",
        ],
        ["Mas continuar assim é pior.", "“Assim eu já conheço.”", "Discute com o cansaço dela."],
      ),
      decisao(
        "São mais de mil cadastros. O que dizer?",
        [
          "Essa parte é nossa: a gente passa tudo, e você confere vinte. Hoje, quanto tempo a equipe perde com o sistema antigo?",
          "“Umas duas horas por dia, somando todo mundo.”",
          "Tira o peso e mostra que ficar também cansa.",
        ],
        [
          "Dá para a sua equipe ir passando aos poucos, uns cinquenta por dia, em um mês está pronto.",
          "“Eles vão me matar.”",
          "Confirma o medo: vai dar trabalho mesmo.",
        ],
        [
          "Mil não é tanto assim.",
          "“Para você, que não vai digitar.”",
          "Diminui o que ela acabou de dizer.",
        ],
      ),
      decisao(
        "Duas horas por dia. Como seguir?",
        [
          "São quarenta horas por mês. A troca toma umas seis de vocês, uma vez só. Quer escolher um mês calmo?",
          "“Julho é parado. Vamos em julho.”",
          "Compara os dois cansaços com números e respeita o ritmo dela.",
        ],
        [
          "Duas horas por dia é um absurdo! Você está pagando gente para ficar olhando a tela. É dinheiro jogado fora.",
          "“Também não é assim.”",
          "O exagero faz ela defender o sistema antigo.",
        ],
        ["Então é só decidir.", "“Vou pensar.”", "O “só” ignora o cansaço, que era o ponto."],
      ),
    ],
    "Ela marcou a troca para julho, e o medo ficou do tamanho certo: seis horas.",
  ),
  situacao(
    "travou-no-contrato",
    "Travou em uma parte do contrato",
    "WhatsApp",
    "vendas-closer-duvidas",
    "Tudo certo para assinar. Aí chega: “meu advogado não gostou da multa”. A multa é de dois meses.",
    [
      decisao(
        "O que você responde?",
        [
          "Faz sentido ele olhar isso. O que preocupa: o valor da multa ou a situação em que ela vale?",
          "“A situação. E se vocês não entregarem?”",
          "Descobre qual é o ponto antes de mexer no contrato.",
        ],
        [
          "Essa multa é padrão, todos os nossos clientes assinam assim, e ninguém nunca reclamou. É normal.",
          "“O meu advogado reclamou.”",
          "Diz que o problema é ele.",
        ],
        [
          "Pode riscar essa parte, sem problema.",
          "“Mas para que ela existia, então?”",
          "Mostra que o contrato não era sério.",
        ],
      ),
      decisao(
        "A preocupação é justa. O que fazer?",
        [
          "Ele tem razão. Se a falha for nossa, não há multa. Vou escrever isso e te mando até as 16h.",
          "“Era só isso mesmo.”",
          "Reconhece um ponto justo e resolve com hora marcada.",
        ],
        [
          "Pode confiar que a gente entrega, então essa situação nunca vai acontecer na prática. Fica tranquila.",
          "“Então pode escrever.”",
          "Se não vai acontecer, não custa colocar no papel.",
        ],
        [
          "Vou ver com o jurídico e te falo.",
          "Três dias depois, ela esfriou.",
          "Sem prazo, a assinatura para.",
        ],
      ),
      decisao(
        "O contrato novo foi enviado. E agora?",
        [
          "Mudei a página 4 e marquei em amarelo. Se ele aprovar hoje, amanhã às 9h a gente começa.",
          "“Aprovou! Assinado.”",
          "Mostra onde olhar e o que acontece em seguida.",
        ],
        [
          "Agora está do jeito que o seu advogado queria. Mais alguma exigência ou podemos assinar?",
          "“Exigência?”",
          "Trata um cuidado normal como incômodo.",
        ],
        [
          "Segue o contrato revisado em anexo.",
          "“O que mudou?”",
          "Ela vai ter que ler tudo de novo.",
        ],
      ),
    ],
    "O contrato ficou melhor para os dois, e a assinatura saiu no mesmo dia.",
  ),
  situacao(
    "o-outro-cobriu",
    "Disse sim, e o fornecedor antigo cobriu",
    "Ligação",
    "vendas-sandler-depois-do-sim",
    "Ontem a pessoa disse sim. Hoje ela liga: “fui cancelar lá, e me deram trinta por cento de desconto para ficar”.",
    [
      decisao(
        "O que você responde?",
        [
          "Que bom que me ligou. É um desconto grande. O que te fez querer sair de lá?",
          "“Eles demoram uma semana para me responder.”",
          "Sem disputa, ela lembra do próprio motivo.",
        ],
        [
          "Eu faço trinta e cinco por cento, então, e a gente já resolve isso agora mesmo.",
          "“Então o seu preço também não era aquele?”",
          "Entrou no leilão e derrubou o próprio preço.",
        ],
        ["Estranho só darem desconto agora, né?", "“É…”", "Provoca, mas não ajuda a decidir."],
      ),
      decisao(
        "Eles demoram uma semana para responder. O que perguntar?",
        [
          "Com o desconto, eles falaram alguma coisa sobre o tempo de resposta?",
          "Ela pensa. “Não. Só do preço.”",
          "Ela mesma percebe que o problema continua.",
        ],
        [
          "Você acha mesmo que eles vão mudar? Empresa assim nunca muda, eu conheço bem o tipo.",
          "“Talvez mudem.”",
          "Fala mal, e ela defende.",
        ],
        [
          "Quanto você ia economizar por mês?",
          "“Uns duzentos reais.”",
          "Coloca o foco justamente na vantagem do outro.",
        ],
      ),
      decisao(
        "Ela viu que nada muda. Como terminar?",
        [
          "A decisão é sua, e eu respeito qualquer uma. Se vier, na terça já te respondo no mesmo dia. O que prefere?",
          "“Vou manter com você. Terça, então.”",
          "Firme e sem pressão. Ela decide pelo motivo dela.",
        ],
        [
          "Você já tinha me dado a sua palavra ontem, e eu até separei a equipe para o seu caso.",
          "“Não me senti bem com isso.”",
          "Culpa não segura cliente.",
        ],
        [
          "Pensa com calma e me liga amanhã.",
          "O outro ligou antes.",
          "Deixa a pessoa sozinha na hora mais difícil.",
        ],
      ),
    ],
    "Ela ficou pelo motivo que a fez sair, e não pelo preço.",
  ),
  situacao(
    "nao-definitivo",
    "Ela disse não, com todas as letras",
    "WhatsApp",
    "vendas-challenger-conduzir",
    "Depois de duas conversas, ela escreve: “pensei bem e não vou seguir. Obrigada pela atenção”.",
    [
      decisao(
        "O que você responde?",
        [
          "Agradeço por me avisar, muita gente só some. Posso te perguntar o que mais pesou? É para eu melhorar.",
          "“Claro. Achei que ia tomar muito do meu tempo.”",
          "Aceita o não e aprende com ele.",
        ],
        [
          "Que pena! E se eu te fizer uma condição especial, que não faço para ninguém, você muda de ideia? É só hoje.",
          "“Não, obrigada.”",
          "Não ouviu a resposta e baixou o próprio valor.",
        ],
        ["Ok.", "E acabou.", "Seco. Ela foi educada com você."],
      ),
      decisao(
        "O que pesou foi o tempo dela. O que dizer?",
        [
          "Faz sentido, e eu não expliquei bem: são duas horas no primeiro mês. Mesmo assim, entendo se não for a hora.",
          "“Duas horas? Achei que fosse por semana.”",
          "Corrige um mal-entendido em uma frase, sem insistir.",
        ],
        [
          "Mas tempo a gente arruma quando é prioridade! Você só precisa se organizar melhor.",
          "“Tchau.”",
          "Uma lição de moral no fim da conversa.",
        ],
        [
          "Se eu fizer tudo por você, aceita?",
          "“Tudo como?”",
          "Promete algo que não vai conseguir cumprir.",
        ],
      ),
      decisao(
        "Ela ficou pensativa. Como encerrar?",
        [
          "Fica com a decisão que fizer sentido. Se quiser retomar, me escreve. E em março te mando um oi. Pode?",
          "“Pode. Talvez eu te chame antes.”",
          "Respeita, deixa a porta aberta e pede licença para voltar.",
        ],
        [
          "Então vamos fechar? Agora que você viu que não é nada daquilo que tinha imaginado. Posso te mandar o contrato agora?",
          "“Não foi isso que eu falei.”",
          "Transforma uma dúvida em pressão.",
        ],
        ["Vou te mandar mensagem toda semana.", "Ela bloqueou o número.", "Vira incômodo."],
      ),
    ],
    "Foi um não respeitado, e por isso ela voltou a escrever três semanas depois.",
  ),
  situacao(
    "pagou-e-nao-manda-nada",
    "Pagou e não envia o que você precisa",
    "WhatsApp",
    "vendas-closer-reforco",
    "Faz duas semanas que a pessoa pagou. Você pediu fotos, textos e acessos. Ela responde “hoje eu mando” e não manda.",
    [
      decisao(
        "Qual a melhor mensagem?",
        [
          "Vi que pedi coisa demais de uma vez. Hoje só preciso de uma: três fotos da loja, do celular mesmo. Consegue?",
          "“Isso eu consigo agora.”",
          "Diminui o pedido até caber no dia dela.",
        ],
        [
          "Estou esperando o material há duas semanas. Sem ele não consigo começar, e o prazo corre. Preciso que você colabore.",
          "“Eu sei, desculpa.” E nada.",
          "Está certo e só aumenta a culpa dela.",
        ],
        ["Quando puder, me manda, tá?", "“Tá!”", "É o que você já vinha fazendo."],
      ),
      decisao(
        "As fotos chegaram. E o resto?",
        [
          "Ótimas! Já estou usando. Amanhã te ligo dez minutos, você fala e eu escrevo os textos. 9h?",
          "“Pode ser. Escrever é que me trava.”",
          "Mostra que andou e tira o que travava.",
        ],
        [
          "Agora só faltam os textos, os acessos, a lista de serviços, os preços e o endereço certinho.",
          "“Vou ver no fim de semana.”",
          "A montanha voltou inteira.",
        ],
        ["Viu como era fácil?", "“É.”", "Faz ela se sentir boba."],
      ),
      decisao(
        "Ligação feita, textos prontos. Como manter o ritmo?",
        [
          "Primeira página no ar! Toda terça te peço uma coisa só. A desta semana já está resolvida.",
          "“Nossa, ficou lindo!”",
          "Mostra resultado e deixa claro o que vem.",
        ],
        [
          "Agora que o material chegou, vou começar a contar o prazo de trinta dias a partir de hoje.",
          "“Ah, só agora?”",
          "Lembra o atraso na hora de comemorar.",
        ],
        [
          "Esperar ficar tudo pronto para mostrar.",
          "“E aí, como está?”",
          "Ela já esperou demais para ver algo.",
        ],
      ),
    ],
    "Uma coisa por vez, e o projeto parado há duas semanas andou em três dias.",
  ),
  situacao(
    "quer-cancelar",
    "Um cliente quer cancelar",
    "Ligação",
    "vendas-sandler-dor",
    "Um cliente de oito meses liga: “quero cancelar”. A voz está cansada, e não brava.",
    [
      decisao(
        "O que você diz primeiro?",
        [
          "Tudo bem, eu cuido disso para você. Antes, me conta: o que aconteceu?",
          "“Não vejo mais resultado. E ninguém me liga.”",
          "Garante o pedido dele. Sem brigar pela saída, ele conta.",
        ],
        [
          "Mas por quê? Os números estão ótimos, você cresceu bastante nesses oito meses com a gente!",
          "“Eu não vi número nenhum.”",
          "Discute com o que ele sente.",
        ],
        [
          "O contrato prevê aviso de 30 dias.",
          "“Eu sei. Pode mandar.”",
          "É verdade, mas a primeira resposta foi uma regra.",
        ],
      ),
      decisao(
        "“Ninguém me liga.” O que responder?",
        [
          "Você tem razão, e isso é falha nossa. Quando foi a última vez que alguém daqui falou com você?",
          "“Em março.”",
          "Assume e procura o fato.",
        ],
        [
          "A gente manda o relatório por e-mail todo mês. Você não está recebendo ou não abriu? Está tudo lá explicado.",
          "“Deve estar lá.”",
          "Joga a falha para ele.",
        ],
        [
          "Vou falar com quem cuidava da sua conta.",
          "“Agora?”",
          "Procura um culpado em vez de cuidar dele.",
        ],
      ),
      decisao(
        "Desde março sem contato. O que propor?",
        [
          "Posso te mostrar em quinze minutos o que mudou desde março? Se depois quiser sair, faço o cancelamento na hora.",
          "“Tá. Amanhã às 9h.”",
          "Pede pouco e mantém a saída garantida.",
        ],
        [
          "Três meses pela metade do preço para você ficar e dar mais uma chance para a gente.",
          "“Não é questão de preço.”",
          "Oferece desconto por algo que era atenção.",
        ],
        ["Só mais um mês, por favor.", "“Para quê?”", "Pede um favor, sem dizer o que vai mudar."],
      ),
    ],
    "Ele viu os números pela primeira vez e ficou, com uma ligação marcada para todo mês.",
  ),
  situacao(
    "cliente-bravo",
    "Um cliente chega bravo",
    "WhatsApp",
    "vendas-sandler-confianca",
    "São 7h30: “ABSURDO! O anúncio saiu com o telefone ERRADO! Estou perdendo cliente desde ontem!”. Você confere, e é verdade.",
    [
      decisao(
        "O que você responde?",
        [
          "Você está certo, o número saiu errado. Já pausei o anúncio. Em dez minutos volta com o certo, e eu te aviso aqui.",
          "“Tá. Estou esperando.”",
          "Reconhece, age e dá um prazo curto.",
        ],
        [
          "Bom dia! Calma, vamos entender o que aconteceu. Você pode me mandar um print, por favor?",
          "“CALMA???”",
          "Pedir calma aumenta a raiva.",
        ],
        [
          "Foi você que aprovou a arte, viu?",
          "“Agora a culpa é minha?”",
          "Mesmo que seja verdade, não é a hora.",
        ],
      ),
      decisao(
        "O anúncio voltou certo. O que falar?",
        [
          "No ar com o número certo, acabei de testar. Ontem, 14 pessoas clicaram. Vou te mandar um jeito de achar essas pessoas.",
          "“Dá para achar?”",
          "Resolve e já cuida do prejuízo.",
        ],
        [
          "Pronto, está resolvido! Pode ficar tranquilo, que agora está tudo certo com o seu anúncio.",
          "“E quem ligou ontem?”",
          "Esqueceu o que ele perdeu.",
        ],
        ["Desculpa, desculpa, mil desculpas!", "“Tá.”", "Muita desculpa e nenhuma ação."],
      ),
      decisao(
        "Como evitar que ele perca a confiança?",
        [
          "O erro foi na nossa conferência. A partir de hoje, duas pessoas checam telefone e link antes de publicar. E ontem não será cobrado.",
          "“Agradeço. Assim, sim.”",
          "Diz a causa, o que muda e como compensa.",
        ],
        [
          "Isso nunca tinha acontecido e pode ter certeza de que não vai acontecer nunca mais.",
          "“Espero.”",
          "Promessa sem dizer o que mudou.",
        ],
        [
          "Quer aproveitar e aumentar a verba?",
          "“Você está brincando?”",
          "Vender agora é não ter ouvido nada.",
        ],
      ),
    ],
    "O erro foi resolvido em dez minutos, e ele contou para outras pessoas como foi tratado.",
  ),
  situacao(
    "aumento-de-preco",
    "Hora de avisar um aumento",
    "Ligação",
    "vendas-challenger-conduzir",
    "Um cliente bom paga o mesmo valor há dois anos. No mês que vem, o preço sobe de R$ 800 para R$ 920.",
    [
      decisao(
        "Como começar o assunto?",
        [
          "Quero te falar de uma mudança no valor, com antecedência. A partir do mês que vem, passa de R$ 800 para R$ 920.",
          "“Hum. Por quê?”",
          "Direto, claro e antes da hora.",
        ],
        [
          "Então… sabe como as coisas estão difíceis, né? Tudo subindo, e a gente também sofre com isso… Nem sei como te falar.",
          "“Fala logo, vai aumentar?”",
          "O rodeio deixa a notícia pior.",
        ],
        [
          "Mandar o boleto novo e esperar.",
          "“Que valor é este aqui?!”",
          "Surpresa no boleto parece esperteza.",
        ],
      ),
      decisao(
        "Ele perguntou por quê. O que responder?",
        [
          "Porque hoje você tem três coisas que não tinha há dois anos: o relatório, o retorno no mesmo dia e as campanhas de data.",
          "“É verdade, melhorou bastante.”",
          "Liga o preço ao que ele recebe.",
        ],
        [
          "Porque os nossos custos subiram muito, principalmente com programas, equipe e impostos.",
          "“Os meus também.”",
          "Os seus custos não são o motivo dele.",
        ],
        ["Porque todo mundo aumentou.", "“Eu não aumentei.”", "Não diz nada sobre ele."],
      ),
      decisao(
        "Ele diz: “vai apertar um pouco”. E agora?",
        [
          "Entendo. Dá para manter os R$ 800 tirando as campanhas de data. Ou fica completo por R$ 920. O que prefere?",
          "“Completo. As campanhas dão resultado.”",
          "Mostra uma saída justa, e ele mesmo vê o valor.",
        ],
        [
          "Tá bom, para você eu deixo no preço antigo, mas não comenta com ninguém, combinado?",
          "“Então nem precisava aumentar?”",
          "O aumento perde o sentido, e nasce um segredo.",
        ],
        [
          "Infelizmente é isso.",
          "“Vou avaliar se continuo.”",
          "Fecha a conversa sem nenhuma opção.",
        ],
      ),
    ],
    "Ele ficou no plano completo e agradeceu o aviso antecipado.",
  ),
  situacao(
    "passou-o-preco-errado",
    "Você passou o preço errado",
    "WhatsApp",
    "vendas-sandler-confianca",
    "Ontem você escreveu R$ 490. O certo é R$ 690. A pessoa respondeu hoje: “fechado, pode mandar!”.",
    [
      decisao(
        "O que você faz?",
        [
          "Que bom! E preciso corrigir um erro meu: escrevi R$ 490, e o certo é R$ 690. Desculpa. Posso te ligar?",
          "“Poxa… pode.”",
          "Conta na hora, assume e abre conversa.",
        ],
        [
          "Mandar o contrato com R$ 690, sem comentar, e explicar só se ela perceber a diferença. Ela já disse sim mesmo.",
          "“O valor está diferente. Que feio.”",
          "Vira desonestidade.",
        ],
        [
          "Dizer que o preço subiu hoje.",
          "“De um dia para o outro?”",
          "É mentira, e ela tem a mensagem de ontem.",
        ],
      ),
      decisao(
        "Na ligação, ela diz: “eu contava com R$ 490”. O que responder?",
        [
          "Entendo, e o erro foi meu. Seguro os R$ 490 no primeiro mês, e depois fica R$ 690. Ainda faz sentido?",
          "“Deixa eu ver… no segundo mês aperta.”",
          "Divide o peso do erro e diz a verdade sobre o depois.",
        ],
        [
          "Mas R$ 690 ainda é muito barato pelo que você vai receber, qualquer outro cobra mais. Pode pesquisar por aí.",
          "“Não foi o que você me disse.”",
          "Ela falou do combinado, e você defendeu o preço.",
        ],
        ["Se não quiser, eu entendo.", "“É, melhor não.”", "Desiste sem tentar consertar."],
      ),
      decisao(
        "No segundo mês aperta. Como ajudar?",
        [
          "Dá para começar com a parte principal, que fica em R$ 490 mesmo. O resto entra quando fizer sentido. Quer?",
          "“Quero. Obrigada por falar a verdade.”",
          "Ajusta o que entra, sem desconto e sem truque.",
        ],
        [
          "Então faço tudo por R$ 490 para sempre, já que eu errei. Fica sendo o nosso combinado. Palavra é palavra, né?",
          "Em três meses, você já atendia sem vontade.",
          "Um erro de um dia virou prejuízo de todo mês.",
        ],
        ["Você acaba acostumando com o valor.", "“Duvido.”", "Ignora o que ela acabou de dizer."],
      ),
    ],
    "O erro contado na hora virou confiança, e o tamanho do serviço ficou certo para ela.",
  ),
  situacao(
    "renovar-e-oferecer-mais",
    "Vai renovar, e dá para oferecer mais",
    "Ligação",
    "vendas-spin-necessidade",
    "O contrato de uma loja vence em um mês. Os anúncios vão bem. Você acha que o próximo passo é cuidar de quem já comprou.",
    [
      decisao(
        "Como abrir a conversa?",
        [
          "Seu contrato vence dia 30. Antes de falar de renovar: o que valeu a pena este ano e o que não valeu?",
          "“Os anúncios valeram. As artes eu quase não usei.”",
          "Olha para trás com honestidade antes de propor.",
        ],
        [
          "Seu contrato vence dia 30. Vou renovar nas mesmas condições para você não se preocupar. Pode ser assim?",
          "“Hum, deixa eu ver antes.”",
          "Decidiu por ela.",
        ],
        ["Tenho uma novidade incrível para você!", "“Lá vem conta.”", "Começa pela sua oferta."],
      ),
      decisao(
        "As artes ela quase não usou. O que dizer?",
        [
          "Então tira as artes, não faz sentido pagar por elas. E quem compra pelo anúncio, volta a comprar?",
          "“Quase ninguém. Compra uma vez só.”",
          "Abre mão do que não serve, e a pergunta mostra o próximo passo.",
        ],
        [
          "É só questão de usar mais! Vou te mandar umas ideias para você aproveitar melhor as artes. Você vai ver.",
          "“Não tenho tempo.”",
          "Defende o que ela já disse que não quer.",
        ],
        [
          "As artes fazem parte do pacote.",
          "“Então eu pago à toa?”",
          "Prende a pessoa ao que ela não usa.",
        ],
      ),
      decisao(
        "Quase ninguém volta. O que propor?",
        [
          "Se um em cada cinco voltasse, o que mudaria para você? No lugar das artes, eu faria isso, no mesmo valor.",
          "“Mudaria tudo. Pode trocar.”",
          "Ela diz o ganho, e a troca tem um motivo claro.",
        ],
        [
          "Tenho um serviço para isso por mais R$ 600 por mês, e aí você fica com o pacote completo. É o que eu recomendo.",
          "“Mais R$ 600?”",
          "Só soma. Ela ainda está pagando pelo que não usa.",
        ],
        ["Isso é normal no comércio.", "“É, né?”", "Você viu a chance e deixou passar."],
      ),
    ],
    "Ela renovou com o que precisava e parou de pagar pelo que não usava.",
  ),
  situacao(
    "pedir-indicacao",
    "Um cliente feliz, e você quer uma indicação",
    "WhatsApp",
    "vendas-closer-reforco",
    "Uma cliente acabou de escrever: “gente, a agenda LOTOU esta semana!! 😍”.",
    [
      decisao(
        "O que você responde primeiro?",
        [
          "Que alegria!! Como foi ver a semana cheia?",
          "“Eu nem acreditei. Até a segunda encheu!”",
          "Primeiro a comemoração é dela. E ela conta o resultado.",
        ],
        [
          "Que alegria!! Aproveitando, você teria três amigas para me indicar que também precisem disso?",
          "“Vou pensar!”",
          "Pulou a alegria dela para pedir um favor.",
        ],
        [
          "Eu falei que ia dar certo!",
          "“Falou mesmo.”",
          "O momento era dela, e você pegou para si.",
        ],
      ),
      decisao(
        "“Até a segunda encheu!” Como pedir a indicação?",
        [
          "Você conhece alguém que ainda sofre com a segunda vazia, como você sofria? Queria ajudar essa pessoa também.",
          "“A minha prima! Ela tem uma clínica de estética.”",
          "Um pedido específico, que faz lembrar de alguém.",
        ],
        [
          "Se conhecer alguém que precise de marketing, me indica? Eu ia ficar muito feliz mesmo.",
          "“Claro, pode deixar!” E esqueceu.",
          "É tão aberto que ninguém vem à cabeça.",
        ],
        ["Se indicar, você ganha desconto.", "“Hum, ok.”", "Uma ajuda sincera vira troca."],
      ),
      decisao(
        "Ela falou da prima. Qual o melhor próximo passo?",
        [
          "Que tal você me apresentar numa mensagem para nós três? Se quiser, te mando uma frase pronta.",
          "“Manda que eu já envio!”",
          "Facilita para ela, e a prima recebe de quem confia.",
        ],
        [
          "Me passa o telefone dela, que eu já ligo hoje mesmo e explico tudo com calma para ela. Qual o nome dela?",
          "“Deixa eu ver com ela antes.”",
          "A prima não autorizou, e a cliente fica desconfortável.",
        ],
        ["Fala para ela me procurar.", "A prima nunca procurou.", "Dá trabalho para as duas."],
      ),
    ],
    "A prima chegou animada, porque quem apresentou foi alguém em quem ela confia.",
  ),
];
