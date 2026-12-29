import type { SecaoDaPagina, TipoDeSecao } from "@/lib/marketing/landing-pages-central";

/**
 * OS ESTILOS DE SITE: como a página se comporta (uma pergunta por vez, conversa, agenda…). O estilo
 * escolhido na ficha dá a estrutura pronta e entra em TODOS os prompts, que já dizem como construir.
 * Guardado em `landing_pages.tecnico.estilo`. Os ids ficam gravados: não renomear. Puro.
 *
 * Estilo novo = um item em `IDS_DOS_ESTILOS` e um em `ESTILOS`.
 */
export const IDS_DOS_ESTILOS = [
  "normal",
  "typeform",
  "agendamento",
  "typeform_agendamento",
  "conversa_whatsapp",
  "outro",
] as const;
export type IdDoEstilo = (typeof IDS_DOS_ESTILOS)[number];

export type SecaoDoEstilo = { tipo: TipoDeSecao } & Partial<Omit<SecaoDaPagina, "id" | "tipo">>;

/** Os estilos de uma pergunta por vez: a capa é opcional. */
export const COM_CAPA_OPCIONAL: readonly string[] = ["typeform", "typeform_agendamento"];

export interface EstiloDeSite {
  id: IdDoEstilo;
  rotulo: string;
  /** Uma linha, para quem escolhe. */
  resumo: string;
  secoes: SecaoDoEstilo[];
  /** Como a página funciona e se parece. Vai em todos os prompts de construção. */
  construir: string[];
  /** Como escrever para este formato. */
  textos: string[];
  /** O que vai para o CRM, além de nome, telefone e UTMs. */
  dados: string[];
  /** Os eventos do GTM, com os nomes que a M1 já usa. */
  eventos: string[];
  /** O que testar antes de publicar. */
  conferir: string[];
}

/**
 * As regras saíram dos modelos que a M1 já usa (o quiz com agenda, a conversa e a página normal),
 * analisados em 29/12/2026. Onde o modelo falhava, a regra pede o certo.
 */
const REGRA_DA_CAPA =
  "Capa, nesta ordem: logo pequeno; título grande em peso normal, só com as palavras fortes em negrito; 3 ou 4 tópicos curtos, cada um com um emoji; uma linha pequena em itálico dizendo para quem é (o filtro); botão com a ação em primeira pessoa.";
const TEXTO_DO_FILTRO =
  "A linha em itálico da capa filtra quem não é o público: para quem é e o mínimo que precisa ter.";
const AVISO_NA_CAPA = "Avise na capa que no fim a pessoa escolhe um horário.";
const SEM_CAPA =
  "Esta página NÃO tem capa: ela já abre na primeira pergunta, com o logo pequeno em cima.";
const SO_COM_CAPA: readonly string[] = [REGRA_DA_CAPA, TEXTO_DO_FILTRO, AVISO_NA_CAPA];

const UMA_POR_VEZ = [
  "É um formulário em tela cheia que mostra UMA tela de cada vez, no estilo Typeform. Não é uma página com rolagem.",
  "Visual minimalista: fundo branco liso, texto quase preto, uma única cor de destaque (botões, progresso e números), sem menu, sem rodapé e sem foto. Conteúdo numa coluna de até 576 px, alinhado à esquerda e no meio da altura da tela.",
  "Títulos em Manrope e textos em Inter, ou as fontes da marca.",
  REGRA_DA_CAPA,
  "Barra de progresso de 3 px fixa no topo, de ponta a ponta. Começa vazia e avança a cada tela.",
  'Tela de pergunta, de cima para baixo: "← Voltar" discreto, o número da pergunta num quadradinho da cor de destaque, a pergunta grande em negrito, uma linha de apoio menor (se houver) e a resposta.',
  "Pergunta de texto: campo só com a linha de baixo, letra grande, já com o cursor nele. O botão Continuar fica apagado até a resposta ser válida, e Enter avança.",
  "Pergunta de escolha: botões largos, um embaixo do outro, com a letra A, B, C num quadradinho. Tocar já marca e avança. No computador, as teclas A, B, C também escolhem.",
  "Troca de tela: a nova sobe um pouco e aparece em até meio segundo. Desligue para quem prefere menos movimento.",
  "Voltar não apaga nada, e recarregar a página continua de onde a pessoa parou.",
  "Use a altura real da tela do celular (100dvh). O teclado não pode cobrir o campo nem o botão.",
  "WhatsApp com máscara (11) 91234-5678, aceitando número colado com +55.",
  "Tudo o que muda fica no começo do código: um bloco CONFIG (marca, cores, capa, tela de quem não se encaixa) e uma lista STEPS com cada pergunta (texto, apoio, campo, opções, progresso e para qual tela cada resposta leva).",
  "Quem não se encaixa vai para outra tela final: agradece, diz que o time vai analisar e oferece outro caminho, como o grupo gratuito: [link do grupo]",
];
const AGENDA = [
  'Topo da agenda: ícone, nome da reunião e duração. Embaixo, o título "Escolha a melhor data e horário".',
  'Duas colunas no computador e uma no celular. De um lado, o calendário do mês com setas: dia livre com contorno na cor de destaque, dia escolhido preenchido, dia sem vaga apagado. Do outro, "Horários disponíveis" do dia, em três botões por linha.',
  "Já abra com o primeiro dia e o primeiro horário livres escolhidos.",
  "Os horários livres vêm da Agenda do CRM, como está no bloco Agenda.",
  'Abaixo da agenda, "Seus dados": nome já preenchido com o que a pessoa disse e e-mail, com o botão Confirmar agendamento. Enquanto envia, o botão mostra "Processando…" e não aceita outro toque.',
  "Deu certo: leve para a página de obrigado, com o dia, a hora e o que acontece agora. Deu errado: avise na mesma tela, sem perder a escolha.",
];
const DADOS_DA_AGENDA = [
  "O horário é marcado direto na Agenda do CRM, com lead.agendar. Não use outra agenda (Calendly, Google Agenda…).",
];
const DADOS_DO_FORMULARIO = [
  'Em "respostas", mande o texto da pergunta e o texto da opção, não códigos.',
  "Chame lead.guardar depois de cada resposta. Quem deu o WhatsApp e saiu no meio também entra no CRM, com o que respondeu.",
  'Quem não se encaixa também vai para o CRM: ao mostrar a tela final dele, chame lead.concluir com "perfil": "fora do perfil" em "respostas".',
  'Se as respostas mostrarem que a pessoa se encaixa no perfil, mande "qualificado": "sim" no lead.concluir, fora de "respostas": ela já entra no CRM como qualificada.',
];
const EVENTO_UNICO =
  'Só dispare os eventos de cadastro quando lead.concluir devolver ok, e mande neles o "event_id" que ele devolve.';
const EVENTOS_DO_QUIZ = [
  'Ao abrir: "Viu Forms". No botão da capa (sem capa, na primeira resposta): "Iniciou Forms".',
  'A cada tela: "passo_formulario", com "passo_atual" (número) e "nome_pergunta".',
  'Quem não se encaixa: "lead_desqualificado", assim que a tela aparece.',
  'Cadastro recebido: "formulario_enviado" e "Enviou Forms - Lead".',
];
const EVENTOS_DA_AGENDA = [
  'Na agenda: "Viu Agendamento". Horário confirmado (lead.agendar com ok): "Agendou", com o "event_id" que ele devolve.',
];
const TEXTOS_DO_QUIZ = [
  "Uma ideia por pergunta, em linguagem de conversa.",
  "Se a estrutura não disser as perguntas, use de 5 a 7 nesta ordem: nome, Instagram da empresa, WhatsApp e só então as que qualificam (faturamento ou tamanho, depois verba). Assim o contato já está garantido se a pessoa desistir.",
  'Pergunta delicada leva uma linha de apoio que tira o medo, como "Suas informações ficam em sigilo e não mudam o preço".',
  "Opções em faixas claras, que não se sobreponham, da maior para a menor. A resposta positiva tem entusiasmo; a negativa é educada.",
  TEXTO_DO_FILTRO,
];
const CONFERIR_O_QUIZ = [
  "Ida e volta entre as perguntas sem perder resposta, e recarregar continua de onde parou.",
  "Cada resposta leva à tela certa, inclusive a de quem não se encaixa.",
  "Quem dá o WhatsApp e desiste no meio, e quem não se encaixa, também chegam ao CRM.",
  "O teclado do celular não cobre o campo nem o botão.",
];
const PERGUNTAS_DO_QUIZ: SecaoDoEstilo[] = [
  {
    tipo: "capa",
    modo: "ideia",
    texto: "3 ou 4 tópicos do que a pessoa ganha",
    para_quem: "Para quem é e o mínimo que precisa ter",
    botao: "A ação que a pessoa quer",
  },
  { tipo: "pergunta", modo: "exato", titulo: "Qual é o seu nome?", resposta: "texto" },
  {
    tipo: "pergunta",
    modo: "exato",
    titulo: "Qual o Instagram da sua empresa?",
    resposta: "texto",
  },
  { tipo: "pergunta", modo: "exato", titulo: "Qual o seu WhatsApp?", resposta: "whatsapp" },
  {
    tipo: "pergunta",
    modo: "ideia",
    titulo: "Pergunta que qualifica (faturamento ou tamanho)",
    resposta: "escolha",
  },
  {
    tipo: "pergunta",
    modo: "ideia",
    titulo: "Pergunta sobre a verba ou o momento",
    resposta: "escolha",
  },
];
const FORA_DO_PERFIL: SecaoDoEstilo = {
  tipo: "final",
  modo: "ideia",
  titulo: "Para quem não se encaixa",
  texto: "Agradece, diz que o time vai analisar e convida para o grupo gratuito",
};

export const ESTILOS: readonly EstiloDeSite[] = [
  {
    id: "normal",
    rotulo: "Landing page normal",
    resumo: "Página com rolagem: argumentos, provas e formulário no fim.",
    secoes: [
      { tipo: "topo", texto: "Chamada pequena, título, uma frase, botão e 2 informações rápidas" },
      { tipo: "livre", disposicao: "cartoes", titulo: "Faixa com 3 informações práticas" },
      { tipo: "sobre", disposicao: "imagem_esquerda" },
      { tipo: "beneficios", disposicao: "cartoes" },
      { tipo: "prova", disposicao: "cartoes" },
      { tipo: "formulario" },
      { tipo: "rodape" },
    ],
    construir: [
      "É uma página única com rolagem, uma seção por ideia, na ordem da estrutura.",
      "Topo ocupando a tela inteira, com foto de fundo escurecida por um degradê para o texto ficar legível. Em cima, só a marca, sem menu.",
      "No topo, nesta ordem: chamada pequena em maiúsculas (oferta e cidade), título enorme com uma parte na cor de destaque, uma frase de apoio, o botão principal e 2 informações rápidas (local, horário).",
      "Logo abaixo, uma faixa fina com 3 informações práticas lado a lado, cada uma com um rótulo pequeno em cima.",
      "Quem somos em duas metades: foto de um lado e texto com botão do outro. Depoimentos em 3 cartões com foto redonda, frase, nome e o que a pessoa faz.",
      "Uma ação só na página inteira: todos os botões descem até o mesmo formulário.",
      "Formulário num cartão centralizado de até 560 px, com poucos campos, rótulo em cima de cada um e o aviso de que o contato será por WhatsApp. No fim, rodapé com endereço e Política de Privacidade.",
      "Uma cor de destaque forte sobre fundo neutro, títulos numa fonte condensada e alta, texto em fonte simples. O botão principal pulsa de leve.",
      "As seções aparecem com um movimento suave ao rolar, feito em poucas linhas, sem biblioteca. Desligue para quem prefere menos movimento.",
      "Carregue antes só a imagem do topo, uma vez, com uma versão menor para celular.",
    ],
    textos: [
      "Título com a promessa e o tamanho de quem oferece. A frase de apoio diz que é grátis (se for), o próximo passo e o limite de vagas, se ele existir de verdade.",
      "Cada seção responde a uma objeção, com título que faz sentido sozinho para quem só passa o olho.",
      "O botão diz a ação em primeira pessoa e se repete ao longo da página.",
      "Depoimento, só de cliente real e com autorização, com a foto da própria pessoa.",
    ],
    dados: [
      'Confira o DDD e o 9 do WhatsApp e mande o número com 55 na frente. As outras perguntas vão em "respostas".',
      "Espere o servidor confirmar antes de ir para a página de obrigado, com o botão travado e um aviso de que está enviando.",
    ],
    eventos: ['Cadastro recebido: "lead_form_submit", com "form_name".', EVENTO_UNICO],
    conferir: [
      "Todos os botões descem até o formulário.",
      "A foto do topo não atrapalha a leitura do título no celular.",
      "Depoimentos, números e fotos são reais e autorizados.",
    ],
  },
  {
    id: "typeform",
    rotulo: "Typeform",
    resumo: "Capa com tópicos e depois uma pergunta por vez, com barra de progresso.",
    secoes: [
      ...PERGUNTAS_DO_QUIZ,
      { tipo: "final", modo: "ideia", titulo: "Recebemos. O que acontece agora" },
      FORA_DO_PERFIL,
    ],
    construir: UMA_POR_VEZ,
    textos: TEXTOS_DO_QUIZ,
    dados: DADOS_DO_FORMULARIO,
    eventos: [...EVENTOS_DO_QUIZ, EVENTO_UNICO],
    conferir: CONFERIR_O_QUIZ,
  },
  {
    id: "agendamento",
    rotulo: "Agendamento direto",
    resumo: "Pouco texto e a agenda logo na primeira tela.",
    secoes: [
      { tipo: "topo", titulo: "O que é a conversa e quanto dura" },
      { tipo: "agenda", modo: "exato", titulo: "Escolha a melhor data e horário" },
      { tipo: "contato", modo: "ideia", titulo: "Nome, WhatsApp e e-mail" },
      { tipo: "final", modo: "ideia", titulo: "Horário marcado" },
      { tipo: "prova", disposicao: "cartoes" },
      { tipo: "perguntas" },
    ],
    construir: [
      "O objetivo é marcar um horário no menor número de toques: dia, hora, nome, WhatsApp e e-mail, pronto.",
      "A agenda aparece já na primeira tela. Texto de apoio, provas e dúvidas ficam abaixo dela.",
      "Visual minimalista: fundo branco liso, uma única cor de destaque, sem menu.",
      ...AGENDA,
    ],
    textos: [
      "O topo diz o que a pessoa leva da conversa, com quem é, quanto dura e que não custa nada (se for o caso).",
    ],
    dados: DADOS_DA_AGENDA,
    eventos: [...EVENTOS_DA_AGENDA, 'Cadastro recebido: "formulario_enviado".', EVENTO_UNICO],
    conferir: [
      "Marcar um horário de teste, ver na agenda e no CRM, e conferir que ele sumiu da página.",
      "Com a agenda fora do ar, a página avisa e não mostra horário inventado.",
      "Dois celulares tentando o mesmo horário: só um consegue, o outro recebe opções.",
    ],
  },
  {
    id: "typeform_agendamento",
    rotulo: "Typeform com agendamento",
    resumo: "Perguntas uma a uma e, no fim, a escolha do horário.",
    secoes: [
      ...PERGUNTAS_DO_QUIZ,
      { tipo: "agenda", modo: "exato", titulo: "Escolha a melhor data e horário" },
      { tipo: "final", modo: "ideia", titulo: "Horário marcado" },
      FORA_DO_PERFIL,
    ],
    construir: [
      ...UMA_POR_VEZ,
      "Depois das perguntas, salve o lead e leve para a página de agendamento (agendamento.html): a última etapa é a agenda, no mesmo visual e com a barra de progresso em 95%. Quem não se encaixa não vê a agenda.",
      ...AGENDA,
    ],
    textos: [...TEXTOS_DO_QUIZ, AVISO_NA_CAPA],
    dados: [...DADOS_DO_FORMULARIO, ...DADOS_DA_AGENDA],
    eventos: [...EVENTOS_DO_QUIZ, ...EVENTOS_DA_AGENDA, EVENTO_UNICO],
    conferir: [
      ...CONFERIR_O_QUIZ,
      "Marcar um horário de teste, ver na agenda e no CRM, e conferir que ele sumiu da página.",
      "Com a agenda fora do ar, a página avisa e não mostra horário inventado.",
    ],
  },
  {
    id: "conversa_whatsapp",
    rotulo: "Conversa de WhatsApp",
    resumo: "Parece um bate-papo: a pessoa responde e a conversa continua.",
    secoes: [
      {
        tipo: "mensagem",
        modo: "ideia",
        titulo: "Boas-vindas",
        texto: "Nome de quem atende e o que vai mostrar",
      },
      {
        tipo: "mensagem",
        modo: "ideia",
        titulo: "Resumo rápido",
        texto: "3 vantagens, uma por balão, com ✓",
      },
      {
        tipo: "mensagem",
        modo: "exato",
        titulo: "Quer ver as opções disponíveis?",
        resposta: "escolha",
        opcoes: [{ texto: "Quero sim" }, { texto: "Agora não" }],
      },
      {
        tipo: "mensagem",
        modo: "ideia",
        titulo: "Pergunta que qualifica",
        resposta: "escolha",
      },
      { tipo: "contato", modo: "ideia", titulo: "Pede o nome e depois o WhatsApp" },
      { tipo: "final", modo: "ideia", titulo: "Despedida pelo nome e próximo passo" },
    ],
    construir: [
      "A página inteira é uma conversa com cara de aplicativo de mensagens no modo escuro, em tela cheia, numa coluna de até 600 px no meio. Só a conversa rola.",
      "Cores: fundo #0b141a com pontinhos quase invisíveis, topo e balões da empresa #202c33, balões da pessoa #005c4b, texto #e9edef, detalhes em verde #00a884.",
      'Topo com um círculo com as iniciais, o nome do atendimento e "online". Balões da empresa à esquerda e da pessoa à direita, com até 78% da largura, a ponta reta do lado de quem fala, a hora e os dois tiques nos da pessoa.',
      'As mensagens chegam uma a uma: "digitando…" com três pontinhos por 0,9 segundo, a mensagem, meio segundo de pausa e a próxima. A tela rola sozinha até a última.',
      "Lista de vantagens: cada item num balão próprio, com um quadradinho verde de ✓, entrando um depois do outro.",
      "Respostas prontas são botões arredondados à direita, abaixo da pergunta. Ao tocar, eles somem e a resposta vira um balão da pessoa.",
      "O campo de digitar, com o botão redondo de enviar, só aparece quando a conversa pede nome ou WhatsApp. Um dado por vez, com o teclado certo.",
      "Se a pessoa digitar algo inválido, a conversa pede de novo com gentileza.",
      'Cada botão leva a um caminho. "Agora não" recebe uma resposta própria e uma segunda chance, nunca a mesma mensagem de quem disse sim.',
      "A conversa segue um roteiro numa lista única no começo do código (tipos: texto, lista, botões e captura), fácil de mudar. Não é uma inteligência artificial respondendo livremente.",
      "O que a pessoa digita entra na tela como texto puro, nunca como HTML.",
      "Não use o logotipo do WhatsApp nem diga que é o aplicativo oficial.",
      "No fim, a despedida usa o nome da pessoa e um botão abre o WhatsApp de verdade com a mensagem pronta: [número com DDD]",
      "Leitores de tela anunciam cada mensagem nova, e quem prefere menos movimento não vê a animação.",
    ],
    textos: [
      "Balões curtos, de até duas frases, com o jeito de falar da empresa e um emoji de vez em quando. Nada de texto de propaganda.",
      "Quem atende tem nome e se apresenta na primeira mensagem. Se for automático, diga isso com naturalidade.",
      "Use o nome da pessoa depois que ela disser. No máximo 6 perguntas.",
    ],
    dados: [
      "Peça SEMPRE o WhatsApp, não só o nome: sem telefone não dá para atender o lead.",
      ...DADOS_DO_FORMULARIO,
      "Se o envio falhar, a conversa não finge que deu certo: tente de novo e, se não der, ofereça o botão do WhatsApp.",
    ],
    eventos: [
      'Ao abrir: "page_view_lp". Na primeira resposta: "form_start".',
      'Cadastro recebido: "lead_form_submit", com "form_name".',
      EVENTO_UNICO,
    ],
    conferir: [
      "A última mensagem está sempre visível, inclusive com o teclado do celular aberto.",
      'O caminho de quem toca em "Agora não".',
      "O lead chega ao CRM com telefone, mesmo se a pessoa não tocar no botão do WhatsApp no fim.",
      "O botão final abre o WhatsApp com o número e a mensagem certos.",
    ],
  },
  {
    id: "outro",
    rotulo: "Outro estilo",
    resumo: "Descreva do seu jeito; o texto entra nos prompts.",
    secoes: [],
    construir: [],
    textos: [],
    dados: [],
    eventos: [],
    conferir: [],
  },
];

export const estiloDe = (id: string): EstiloDeSite | null =>
  ESTILOS.find((e) => e.id === id) ?? null;

const lista = (itens: readonly string[]) => itens.map((i) => `- ${i}`).join("\n");

type Parte = "construir" | "textos" | "dados" | "eventos" | "conferir";
const TITULO_DA_PARTE: Record<Parte, string> = {
  construir: "Como esta página funciona (siga à risca)",
  textos: "Como escrever para este estilo",
  dados: "Dados deste estilo",
  eventos: "Eventos para o GTM (use exatamente estes nomes)",
  conferir: "Confira também, por causa do estilo",
};

/** O estilo escolhido em texto, para o começo de todo prompt. Vazio = nada escolhido. */
export function estiloEmTexto(id: string, detalhes: string, semCapa = false): string {
  const e = estiloDe(id);
  const extra = detalhes.trim();
  return [
    !e
      ? null
      : e.id === "outro"
        ? null
        : `Estilo da página: ${e.rotulo}. ${semCapa ? "Uma pergunta por vez, sem capa." : e.resumo}`,
    extra
      ? `${e?.id === "outro" ? "Estilo da página" : "Detalhes do estilo"}: ${extra}`
      : e?.id === "outro"
        ? "Estilo da página: [descreva o estilo na ficha]"
        : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Um bloco de regras do estilo, já com a linha em branco antes. Sem regra, nada. */
export function regrasDoEstilo(id: string, parte: Parte, semCapa = false): string {
  const todos = estiloDe(id)?.[parte] ?? [];
  const itens = semCapa
    ? [
        ...(parte === "construir" ? [SEM_CAPA] : []),
        ...todos.filter((i) => !SO_COM_CAPA.includes(i)),
      ]
    : todos;
  return itens.length > 0 ? `\n\n${TITULO_DA_PARTE[parte]}:\n${lista(itens)}` : "";
}
