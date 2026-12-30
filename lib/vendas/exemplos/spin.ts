/** Exemplos do SPIN. Texto escrito para o app, sem cliente real. A ordem vai para o banco: novos entram no fim. */
import { exemplo, type Exemplos } from "./tipos";

export const SPIN: Exemplos = {
  "vendas-spin-situacao": [
    exemplo(
      "Você vai ligar para uma oficina mecânica. No Google, viu que ela tem muitas avaliações boas. Como começar?",
      [
        "Vi que o pessoal elogia muito o atendimento. Hoje, a maioria chega por indicação ou pela internet?",
        "Usa o que você pesquisou e pergunta um fato que não estava lá.",
      ],
      [
        "Oi! Vocês trabalham com carro nacional e importado? Abrem aos sábados? Quantos mecânicos são?",
        "Está tudo na página da oficina. A ligação começa parecendo pesquisa de telemarketing.",
      ],
      [
        "Com tanta avaliação boa, por que vocês ainda não anunciam?",
        "Já cobra uma decisão. Você nem sabe se eles anunciam ou não.",
      ],
    ),
    exemplo(
      "Uma clínica odontológica respondeu ao seu anúncio pelo WhatsApp com um “oi”. Qual a primeira pergunta?",
      [
        "Oi! Para eu te ajudar direito: hoje, quem cuida da agenda de vocês, uma pessoa ou um sistema?",
        "Uma pergunta só, fácil de responder pelo celular, que já mostra como a clínica funciona.",
      ],
      [
        "Oi! Me passa nome, endereço, número de dentistas, faturamento e quantos pacientes atendem.",
        "É um cadastro. Muita gente para de responder ali mesmo.",
      ],
      [
        "Oi! Segue o nosso catálogo com todos os serviços e valores.",
        "Você respondeu um “oi” com um arquivo, sem saber o que a clínica procura.",
      ],
    ),
    exemplo(
      "Você já fez três perguntas sobre a rotina de um restaurante, e a dona respondeu tudo. O que fazer agora?",
      [
        "Ótimo, já entendi como funciona. E dessa rotina toda, o que mais te cansa?",
        "Já dá para sair dos fatos. A próxima pergunta procura o problema.",
      ],
      [
        "Só mais algumas: quantas mesas, quantos garçons, qual o fornecedor e desde quando?",
        "Os fatos já bastam. Mais perguntas assim, e a conversa vira questionário.",
      ],
      [
        "Pronto, então já posso te mostrar os nossos planos.",
        "Você sabe como funciona, mas ainda não sabe se existe um problema.",
      ],
    ),
    exemplo(
      "Você quer entender como uma academia cuida de quem pede informação e não se matricula. O que perguntar?",
      [
        "Quando alguém pergunta o preço e não fecha na hora, o que acontece com esse contato depois?",
        "Pede um fato concreto e deixa a pessoa contar o caminho inteiro.",
      ],
      [
        "Vocês têm um processo de acompanhamento de contatos, né?",
        "Pergunta que já traz a resposta. Ela diz “temos”, e você não descobre nada.",
      ],
      [
        "Vocês perdem muita matrícula por não chamar as pessoas de volta? Quantas vocês acham que já perderam este ano?",
        "Aponta uma falha antes de saber como eles fazem.",
      ],
    ),
    exemplo(
      "A pessoa está respondendo só “sim”, “não” e “mais ou menos”. O que mudar?",
      [
        "Me conta como foi ontem, do primeiro cliente até a hora de fechar.",
        "Pede uma história de um dia real. É mais fácil de contar e traz muito mais.",
      ],
      [
        "Continuar com perguntas de sim ou não, só que mais rápido.",
        "O problema é o tipo de pergunta. Mais rápido, vira interrogatório.",
      ],
      [
        "Parar de perguntar e apresentar, já que ela não quer conversar. Quem fala pouco prefere ouvir.",
        "Ela pode querer. Suas perguntas é que não davam espaço.",
      ],
    ),
    exemplo(
      "O site da escola de idiomas mostra os cursos, os horários e os preços. O que vale perguntar na reunião?",
      [
        "Vi os cursos no site. Das pessoas que fazem a aula de teste, quantas costumam se matricular?",
        "Mostra que você leu e busca um número que só quem está lá dentro tem.",
      ],
      [
        "Quais cursos vocês oferecem, e em quais horários?",
        "A resposta estava a um clique. A pessoa sente que está perdendo tempo.",
      ],
      [
        "Por que o preço de vocês é mais alto que o da escola da frente?",
        "Compara e cobra uma explicação logo na primeira pergunta.",
      ],
    ),
    exemplo(
      "Você perguntou quantas vendas a loja faz por mês, e a pessoa respondeu: “não faço ideia”. E agora?",
      [
        "Sem problema. Pensando na semana passada, foram mais perto de dez ou de cinquenta?",
        "Um período curto e duas referências ajudam a chegar a um número aproximado.",
      ],
      [
        "Mas como você toca a loja sem saber quantas vendas faz? Isso é o básico de qualquer negócio.",
        "Constrange. Ela vai evitar admitir qualquer outra coisa.",
      ],
      [
        "Tudo bem, vamos deixar os números de lado.",
        "Você vai precisar deles para mostrar o tamanho do problema.",
      ],
    ),
    exemplo(
      "Na primeira pergunta, a pessoa contou tudo de uma vez: a equipe, os horários, o sistema. O que fazer?",
      [
        "Anotar e perguntar só o que faltou: “e quem responde quando a recepção está ocupada?”.",
        "Mostra que você ouviu e completa a informação sem repetir nada.",
      ],
      [
        "Seguir a sua lista de perguntas na ordem, para não esquecer nenhuma. Cada uma tem o seu motivo.",
        "Você vai perguntar o que ela acabou de dizer.",
      ],
      [
        "Interromper para voltar ao começo: “calma, vamos por partes”.",
        "Você cortou justamente quem estava disposta a contar.",
      ],
    ),
    exemplo(
      "Você vai falar com um escritório de contabilidade indicado por um cliente seu. Qual a melhor primeira pergunta?",
      [
        "Quem indicou me disse que vocês cresceram bastante. Como está dividida a equipe hoje?",
        "Parte do que você já sabe e pede um fato que ajuda nas próximas perguntas.",
      ],
      [
        "Me fala um pouco sobre a sua empresa.",
        "É tão aberta que a pessoa não sabe por onde começar, e mostra que você não se preparou.",
      ],
      [
        "Quem indicou me contou que vocês estão com problemas na equipe. É verdade? O que aconteceu?",
        "Expõe quem indicou e deixa a pessoa desconfortável logo de cara.",
      ],
    ),
  ],
  "vendas-spin-problema": [
    exemplo(
      "Você já entendeu como o salão agenda os horários: tudo num caderno. Qual pergunta procura o problema?",
      [
        "E com o caderno, o que costuma dar errado num sábado cheio?",
        "Leva a pessoa para um momento real, em que o problema aparece sozinho.",
      ],
      [
        "Caderno? Ninguém mais usa isso. Por que não trocaram ainda?",
        "Critica a escolha dela. A resposta vai ser uma defesa do caderno.",
      ],
      [
        "Você sabia que um sistema resolve tudo isso em um dia?",
        "Oferece a solução antes de existir um problema na conversa.",
      ],
    ),
    exemplo(
      "Você pergunta sobre dificuldades, e o dono da loja diz: “aqui está tudo certo”. O que perguntar?",
      [
        "Que bom! Se você pudesse mudar uma coisa na rotina da loja, qual seria?",
        "Respeita a resposta e abre espaço para algo que ele não chama de problema.",
      ],
      [
        "Impossível, toda loja tem problema.",
        "Contraria o que ele disse. Agora ele precisa provar que está tudo certo.",
      ],
      [
        "Ótimo. Então vou te mostrar como ficar ainda melhor. Tenho uma apresentação rápida aqui.",
        "Sem um incômodo, “ainda melhor” não tem urgência nenhuma.",
      ],
    ),
    exemplo(
      "A pessoa contou três problemas de uma vez: atraso, falta de gente e cliente reclamando. O que fazer?",
      [
        "Desses três, qual você resolveria primeiro se pudesse escolher só um?",
        "Deixa a pessoa dizer o que pesa mais. A conversa ganha foco.",
      ],
      [
        "Escolher o que o seu serviço resolve e seguir por ele.",
        "Pode ser o menos importante para ela, e o interesse some.",
      ],
      [
        "Resolver os três na hora, um por um, com sugestões.",
        "Você virou consultor de graça e não descobriu o tamanho de nenhum.",
      ],
    ),
    exemplo(
      "Uma imobiliária diz: “os contatos que chegam são ruins”. Qual a melhor pergunta?",
      [
        "O que é um contato ruim para você? Me conta do último que chegou.",
        "“Ruim” pode ser muita coisa. O exemplo mostra qual é o problema de verdade.",
      ],
      [
        "É porque o anúncio está mal feito. A gente arruma isso. Em uma semana já muda.",
        "Você adivinhou. Pode ser o anúncio, o preço ou o tempo de resposta.",
      ],
      [
        "Entendo. E quantos corretores vocês têm?",
        "Ela abriu um problema, e você voltou para os fatos.",
      ],
    ),
    exemplo(
      "A dona de um pet shop suspira e diz: “dezembro é uma loucura”. O que responder?",
      ["O que mais pesa nessa loucura?", "Pega o fio que ela soltou e pede só um pouco mais."],
      ["Imagino! E em janeiro, melhora?", "Muda de mês e foge do que ela queria contar."],
      [
        "Loucura é bom, sinal de que está vendendo!",
        "Transforma a reclamação em elogio. Ela desiste de explicar.",
      ],
    ),
    exemplo(
      "O gerente conta: “o sistema é bom, só que trava às vezes”. Como seguir?",
      [
        "Quando trava, o que a equipe faz até voltar?",
        "Mostra o problema acontecendo e o trabalho a mais que ele dá.",
      ],
      ["Então o sistema não é bom, né?", "Coloca a pessoa contra a própria escolha."],
      [
        "O nosso nunca trava. Quer ver uma demonstração?",
        "Cedo demais, e “nunca” é uma promessa difícil de cumprir.",
      ],
    ),
    exemplo(
      "Você acha que o problema da escola é a falta de retorno aos pais. A diretora ainda não falou nisso. O que fazer?",
      [
        "Perguntar: “quando um pai manda mensagem à noite, como ele recebe a resposta?”.",
        "Leva até o ponto que você viu, mas quem conclui é ela.",
      ],
      [
        "Avisar: “o maior problema de vocês é que os pais ficam sem retorno”. Assim ela já entende por que precisa de ajuda.",
        "Mesmo certo, o problema é seu. Ela precisa enxergar para querer resolver.",
      ],
      [
        "Esperar ela falar, sem tocar no assunto.",
        "Ela pode nem saber que isso acontece. Uma boa pergunta ajuda.",
      ],
    ),
    exemplo(
      "A pessoa diz: “o problema é que falta dinheiro para investir”. O que perguntar?",
      [
        "E o que você acha que está segurando a entrada de dinheiro hoje?",
        "Falta de dinheiro costuma ser efeito. A pergunta procura a causa.",
      ],
      [
        "Temos um plano mais barato que talvez caiba.",
        "Você ainda não sabe o problema e já está mexendo no preço.",
      ],
      [
        "Sem investir, você nunca vai sair dessa situação. Alguma coisa você vai ter que arriscar.",
        "Parece bronca, e não ajuda a entender nada.",
      ],
    ),
    exemplo(
      "Ela disse: “perco muito tempo respondendo a mesma coisa”. Você quer guardar isso para o final. O que fazer?",
      [
        "Anotar a frase do jeito que ela falou e perguntar: “qual é a pergunta que mais se repete?”.",
        "Você guarda as palavras dela para o resumo e ainda entende melhor o problema.",
      ],
      [
        "Anotar “precisa automatizar o atendimento” e seguir.",
        "Isso é a sua solução, e não o que ela disse. No resumo, ela não se reconhece.",
      ],
      [
        "Não anotar nada, para não quebrar o clima da conversa.",
        "Você vai esquecer justamente a frase mais forte. Avise que vai anotar, e pronto.",
      ],
    ),
  ],
  "vendas-spin-implicacao": [
    exemplo(
      "A clínica disse que cinco pacientes faltam por semana. Cada consulta custa R$ 200. Qual a melhor pergunta?",
      [
        "Cinco por semana, a R$ 200. Quanto isso dá no mês, pelas suas contas?",
        "Os números são dela, e a conta também. O resultado fica difícil de ignorar.",
      ],
      [
        "Isso é um absurdo de dinheiro jogado fora, hein? Eu não conseguiria dormir com isso.",
        "Quem dá o tamanho do problema é você, e com tom de crítica.",
      ],
      [
        "E por que os pacientes faltam tanto?",
        "Boa pergunta, mas de problema. O custo ainda não apareceu.",
      ],
    ),
    exemplo(
      "O dono da oficina faz os orçamentos à noite, em casa. Dinheiro ele diz que não perde. Que consequência explorar?",
      [
        "E quando você passa a noite nos orçamentos, o que fica para depois?",
        "Nem todo custo é dinheiro. Tempo e descanso também pesam.",
      ],
      [
        "Então, se não perde dinheiro, não é bem um problema. Tem mais alguma coisa que incomoda na oficina?",
        "Você descartou o que mais cansa essa pessoa.",
      ],
      [
        "Sua família não reclama de você trabalhar à noite?",
        "Entra na casa dele sem convite e mexe com culpa.",
      ],
    ),
    exemplo(
      "Uma loja virtual demora três dias para postar os pedidos. A dona acha isso normal. O que perguntar?",
      [
        "Nesses três dias, o que os clientes costumam mandar de mensagem?",
        "Liga o atraso a outro efeito: mais gente perguntando e mais trabalho para ela.",
      ],
      [
        "Você sabia que os grandes sites entregam no mesmo dia?",
        "Compara com quem tem outra estrutura. Ela descarta na hora.",
      ],
      [
        "Três dias? Desse jeito você vai perder todos os clientes.",
        "Exagero. Ela sabe que não perdeu todos e para de levar você a sério.",
      ],
    ),
    exemplo(
      "A pessoa fez a conta e viu que perde R$ 4 mil por mês. Ficou em silêncio. O que você faz?",
      [
        "Esperar alguns segundos e perguntar: “o que você pensa desse número?”.",
        "O silêncio é ela pensando. A pergunta deixa que ela mesma conclua.",
      ],
      [
        "Falar logo do seu serviço, antes que o susto passe.",
        "Você interrompe o momento mais importante da conversa.",
      ],
      [
        "Completar: “e em um ano são quase R$ 50 mil, imagina em cinco!”. E dizer que ainda dá tempo.",
        "Empilhar números depois do impacto vira pressão.",
      ],
    ),
    exemplo(
      "Só a gerente sabe mexer na planilha do estoque. Qual pergunta mostra o risco?",
      [
        "Quando ela tira férias, como fica o estoque?",
        "Uma cena que já aconteceu ou vai acontecer. O risco fica claro sem drama.",
      ],
      [
        "E se ela pedir demissão amanhã e levar tudo com ela?",
        "Cria medo e coloca a gerente como ameaça.",
      ],
      ["Ela gosta de trabalhar com planilha?", "Pergunta simpática, mas não chega à consequência."],
    ),
    exemplo(
      "A escola perdeu oito alunos no semestre. A direção diz: “é normal, sempre sai gente”. Como seguir?",
      [
        "Para repor esses oito, quantas visitas vocês precisam fazer?",
        "Mostra o trabalho escondido: buscar aluno novo custa mais do que parece.",
      ],
      [
        "Normal não é. Alguma coisa está errada na escola.",
        "Você acusa. A direção vai defender a escola.",
      ],
      [
        "Verdade, toda escola perde aluno. E o marketing, como vai? Vocês postam todo dia?",
        "Você concordou que não é problema e mudou de assunto.",
      ],
    ),
    exemplo(
      "Você não sabe quanto o problema custa, e a pessoa também não. O que fazer?",
      [
        "Vamos estimar juntos? Quantas vezes isso acontece numa semana ruim?",
        "Uma estimativa feita a dois, com um dado simples, vale mais do que um número seu.",
      ],
      [
        "Usar um número de mercado que você ouviu numa palestra. Um número redondo sempre impressiona mais.",
        "Sem saber de onde vem, ela pode perguntar a fonte, e você não tem.",
      ],
      [
        "Pular essa parte e falar da solução.",
        "Sem saber quanto custa o problema, qualquer preço parece caro.",
      ],
    ),
    exemplo(
      "O restaurante erra uns dois pedidos por noite. A dona diz: “a gente refaz e pronto”. O que perguntar?",
      [
        "Quando refaz, o que acontece com a mesa que estava esperando e com a cozinha?",
        "Mostra que um erro puxa outros: atraso, comida perdida e cliente irritado.",
      ],
      [
        "Dois por noite é pouco, tem lugar que erra dez.",
        "Consola, e o problema deixa de existir.",
      ],
      ["Por que os garçons erram tanto?", "Procura culpado, e não consequência."],
    ),
    exemplo(
      "Você já explorou o custo em dinheiro, em tempo e na equipe. A pessoa parece abatida. Qual é o próximo passo?",
      [
        "Dá para mudar isso. Se estivesse resolvido, o que você ia notar primeiro?",
        "Já basta de peso. A pergunta leva a conversa para o que ela quer.",
      ],
      [
        "Perguntar mais uma consequência, para garantir que ela feche. Quanto mais ela sentir, melhor.",
        "Passar do ponto vira crueldade, e ela quer sair da conversa.",
      ],
      [
        "Dizer que é assim com todo mundo, para ela ficar melhor.",
        "Alivia agora e apaga o motivo de mudar.",
      ],
    ),
  ],
  "vendas-spin-necessidade": [
    exemplo(
      "A dona do salão disse que perde R$ 3 mil por mês com faltas. O que perguntar antes de apresentar?",
      [
        "Se metade dessas pessoas passasse a vir, o que você faria primeiro?",
        "Uma melhora possível, e não perfeita. Ela imagina e conta o que valoriza.",
      ],
      [
        "Você ia adorar recuperar esses R$ 3 mil, não ia?",
        "Só existe uma resposta. Ela concorda por educação e não pensa em nada.",
      ],
      [
        "Nosso lembrete automático resolve isso. Quer ver como funciona? É só ligar, e ele avisa todo mundo na véspera.",
        "Ela ainda não disse o que ganha com isso. A solução chega fria.",
      ],
    ),
    exemplo(
      "Você pergunta o que mudaria se o problema acabasse, e a pessoa diz: “ah, ia ser bom”. E agora?",
      [
        "Bom em que sentido? O que ia mudar na sua semana?",
        "“Bom” é vago. Mais uma pergunta, e ela descreve o ganho de verdade.",
      ],
      [
        "Ia mesmo! Você ia vender mais, descansar mais e crescer.",
        "Você respondeu por ela. O ganho agora é seu, e não dela.",
      ],
      ["Então vamos fechar?", "Um “ia ser bom” ainda não é uma decisão."],
    ),
    exemplo(
      "O gerente quer uma equipe que não dependa dele para tudo. Qual pergunta faz ele ver o valor?",
      [
        "Se a equipe resolvesse sozinha as dúvidas simples, o que você faria com esse tempo?",
        "Parte do que ele disse que quer e mostra o que ele ganha.",
      ],
      ["Você concorda que delegar é importante?", "É uma opinião geral. Não fala do caso dele."],
      [
        "Por que você ainda não treinou a equipe para isso?",
        "Volta ao problema e soa como cobrança.",
      ],
    ),
    exemplo(
      "A pessoa disse o que quer: “chegar em casa às seis”. Como usar isso na apresentação?",
      [
        "Você falou em chegar em casa às seis. Esta parte aqui é a que tira o fechamento da sua mão.",
        "Liga a solução ao que ela pediu, com as palavras dela.",
      ],
      [
        "Nosso serviço aumenta a produtividade em várias áreas da empresa.",
        "É genérico. Ela disse uma coisa bem concreta, e você trocou por outra.",
      ],
      [
        "Com a gente, você vai chegar em casa às quatro!",
        "Aumenta a promessa sem saber se é possível.",
      ],
    ),
    exemplo(
      "Duas pessoas estão na reunião: a dona e a recepcionista. A dona já disse o que ganha. O que fazer?",
      [
        "E para você, na recepção, o que ia mudar se as confirmações saíssem sozinhas?",
        "Quem usa todo dia também precisa ver vantagem, e a dona escuta.",
      ],
      [
        "Seguir para o preço, porque quem paga já entendeu.",
        "A recepcionista vai ser consultada depois, e ela não viu nada para si.",
      ],
      [
        "Explicar para a recepcionista por que vai ser melhor para ela. Assim ela já sai da reunião convencida.",
        "Perguntando, ela mesma diria. Explicando, parece imposição.",
      ],
    ),
    exemplo(
      "Você percebe que o ganho que a pessoa espera é maior do que o seu serviço entrega. O que fazer?",
      [
        "Essa parte a gente resolve; a outra, não. Mesmo assim, faria diferença para você?",
        "Ajusta o tamanho antes de vender. Evita um cliente frustrado.",
      ],
      [
        "Deixar assim. Depois que ela entrar, você explica.",
        "É a receita do cancelamento e da avaliação ruim.",
      ],
      ["Dizer que com o tempo o serviço chega lá.", "“Com o tempo” é uma promessa disfarçada."],
    ),
    exemplo(
      "Você quer que a pessoa explique o ganho para o sócio dela depois. Qual pergunta ajuda?",
      [
        "Se você fosse contar para o seu sócio o que isso resolve, o que diria?",
        "Ela ensaia a explicação com você e já mostra se entendeu.",
      ],
      [
        "Pode mandar o meu contato para o seu sócio?",
        "Pode ser útil, mas não ajuda a pessoa a enxergar nem a contar o valor.",
      ],
      [
        "Seu sócio vai concordar, com certeza. É um ótimo negócio. Se ele tiver dúvida, eu convenço.",
        "Você não conhece o sócio, e ela sabe disso.",
      ],
    ),
    exemplo(
      "A pessoa descreveu bem o que quer e perguntou: “e vocês conseguem fazer isso?”. O que responder?",
      [
        "Conseguimos a maior parte. Posso te mostrar como, em três passos?",
        "Ela pediu a solução. Agora sim é hora de apresentar, curto e honesto.",
      ],
      [
        "Antes disso, me fala mais: o que mais mudaria? E depois disso, o que viria?",
        "Ela já está pronta. Perguntar de novo parece fuga.",
      ],
      [
        "Conseguimos tudo! Pode confiar.",
        "“Tudo” não explica nada e cria uma expectativa que pode não se cumprir.",
      ],
    ),
    exemplo(
      "Um escritório de advocacia quer responder mais rápido. Você pergunta o que mudaria, e a sócia diz: “nada demais”. O que fazer?",
      [
        "Entendi. Então o que faria diferença para vocês neste ano?",
        "Você descobriu cedo que esse não é o ponto. Procure o que importa.",
      ],
      [
        "Insistir: “mas responder rápido traz muito mais cliente!”.",
        "Você quer mais do que ela. A venda fica nas suas costas.",
      ],
      [
        "Seguir a apresentação da resposta rápida, que está pronta.",
        "Ela acabou de dizer que isso não pesa.",
      ],
    ),
  ],
};
