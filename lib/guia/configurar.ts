/**
 * AS PÁGINAS DE CONFIGURAÇÃO DO GUIA — a lista, em ordem. Cada uma abre DENTRO do Guia
 * (`/app/guia/configurar/<chave>`) e traz o formulário oficial da tela correspondente do app: é o
 * mesmo componente e a mesma rota de gravação, então o que se preenche aqui já vale na tela oficial.
 * A configuração do Guia aponta para cá pelo passo que o app lê (`passo`).
 */
export const CONFIGURACOES_DO_GUIA = [
  {
    chave: "empresa",
    titulo: "Dados da empresa",
    descricao: "Nome, fuso horário e moeda. O app usa isto em datas, horários e valores.",
    passos: ["P00.2"],
    oficial: "Configurações › Sua empresa e marca",
    exigeAdmin: true,
  },
  {
    chave: "marca",
    titulo: "Marca da empresa",
    descricao: "Nome, cor e logo que a empresa mostra para quem trabalha no app.",
    passos: ["P00.3"],
    oficial: "Configurações › Sua empresa e marca",
    exigeAdmin: true,
  },
  {
    chave: "equipe",
    titulo: "Equipe e papéis",
    descricao: "Quem faz parte da empresa e o papel de cada pessoa (agência ou cliente).",
    passos: ["P00.4"],
    oficial: "Equipe",
    exigeAdmin: false,
  },
  {
    chave: "horarios",
    titulo: "Horários de atendimento",
    descricao: "Dias e horas em que cada pessoa atende. A agenda só oferece horários depois disto.",
    passos: ["P42"],
    oficial: "Equipe › Atendimento",
    exigeAdmin: false,
  },
  {
    chave: "agenda",
    titulo: "Agenda: tipos de reunião e Google",
    descricao:
      "O que se pode marcar, quanto dura, lembretes, dias bloqueados e as agendas do Google.",
    passos: ["P42", "P43"],
    oficial: "Configurações › Tipos de agendamento",
    exigeAdmin: false,
  },
  {
    chave: "conexoes",
    titulo: "Conexões: WhatsApp, Meta Ads e formulários",
    descricao:
      "Por onde a empresa fala com o cliente e recebe leads: WhatsApp, anúncios da Meta e webhooks de formulário.",
    passos: ["P32", "P33", "P34"],
    oficial: "Conexões",
    exigeAdmin: true,
  },
  {
    chave: "respostas-rapidas",
    titulo: "Respostas rápidas",
    descricao: "Mensagens prontas para o atendimento responder em segundos.",
    passos: ["P45"],
    oficial: "Respostas rápidas",
    exigeAdmin: false,
  },
] as const;

export type ChaveDeConfiguracao = (typeof CONFIGURACOES_DO_GUIA)[number]["chave"];
export type ConfiguracaoDoGuia = (typeof CONFIGURACOES_DO_GUIA)[number];

export const configuracaoPorChave = (chave: string): ConfiguracaoDoGuia | undefined =>
  CONFIGURACOES_DO_GUIA.find((c) => c.chave === chave);

/** As páginas que cuidam de um passo, na ordem da lista (um passo pode ter mais de uma). */
export const configuracoesDoPasso = (passo: string | undefined): ConfiguracaoDoGuia[] =>
  passo ? CONFIGURACOES_DO_GUIA.filter((c) => (c.passos as readonly string[]).includes(passo)) : [];

export const hrefDaConfiguracao = (chave: ChaveDeConfiguracao): string =>
  `/app/guia/configurar/${chave}`;
