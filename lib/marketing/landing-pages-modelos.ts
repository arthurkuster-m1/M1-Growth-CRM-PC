import { envioEmTexto } from "@/lib/marketing/envio-do-lead";
import {
  COM_CAPA_OPCIONAL,
  estiloDe,
  estiloEmTexto,
  regrasDoEstilo,
  type SecaoDoEstilo,
} from "@/lib/marketing/estilos-de-lp";
import {
  TIPOS_DE_PASSO,
  type Disposicao,
  type EstiloDaPagina,
  type EtapaDoPrompt,
  type PaginaCompleta,
  type SecaoDaPagina,
  type ModoDoTexto,
  type TipoDeResposta,
  type TipoDeSecao,
} from "@/lib/marketing/landing-pages-central";

/** Os textos e modelos prontos da central de landing pages. Puro. */
export const ROTULO_DA_SECAO: Record<TipoDeSecao, string> = {
  topo: "Topo (primeira tela)",
  dor: "Problema",
  beneficios: "Benefícios",
  como_funciona: "Como funciona",
  prova: "Provas e depoimentos",
  oferta: "Oferta",
  sobre: "Quem somos",
  perguntas: "Perguntas frequentes",
  formulario: "Formulário",
  rodape: "Rodapé",
  capa: "Capa",
  pergunta: "Pergunta",
  contato: "Nome e contato",
  agenda: "Escolha do horário",
  mensagem: "Mensagem da conversa",
  final: "Tela final",
  livre: "Seção livre",
};

export const ROTULO_DA_DISPOSICAO: Record<Disposicao, string> = {
  centro: "Tudo no centro",
  imagem_direita: "Imagem à direita",
  imagem_esquerda: "Imagem à esquerda",
  cartoes: "Em cartões",
};

export const ROTULO_DO_MODO: Record<ModoDoTexto, string> = {
  exato: "Texto exato, copie como está",
  ideia: "É a ideia, a IA escreve",
};

export const ROTULO_DA_RESPOSTA: Record<TipoDeResposta, string> = {
  texto: "Texto curto",
  whatsapp: "WhatsApp",
  email: "E-mail",
  numero: "Número",
  escolha: "Escolher uma opção",
  varias: "Escolher várias opções",
};

export const temOpcoes = (s: Pick<SecaoDaPagina, "tipo" | "resposta">) =>
  (s.tipo === "pergunta" || s.tipo === "mensagem") &&
  (s.resposta === "escolha" || s.resposta === "varias");

export const ROTULO_DA_ETAPA: Record<EtapaDoPrompt, string> = {
  estrategia: "Estratégia",
  design: "Design",
  textos: "Textos",
  front_end: "Front-end (a tela)",
  back_end: "Back-end (os leads)",
  outro: "Outro",
};

export function novaSecao(
  tipo: TipoDeSecao,
  id: string,
  disposicao: Disposicao = "centro",
): SecaoDaPagina {
  return { id, tipo, titulo: "", texto: "", visual: "", disposicao };
}

/** Sem estilo escolhido (ou "Outro"), a estrutura completa de captação. */
const SECOES_DE_CAPTACAO: SecaoDoEstilo[] = [
  { tipo: "topo", disposicao: "imagem_direita" },
  { tipo: "dor" },
  { tipo: "beneficios", disposicao: "cartoes" },
  { tipo: "como_funciona", disposicao: "cartoes" },
  { tipo: "prova", disposicao: "cartoes" },
  { tipo: "oferta" },
  { tipo: "perguntas" },
  { tipo: "formulario" },
  { tipo: "rodape" },
];

/** A estrutura pronta do estilo. */
export function estruturaDoEstilo(estilo: EstiloDaPagina, novoId: () => string): SecaoDaPagina[] {
  const escolhido = estiloDe(estilo);
  const secoes = escolhido?.secoes.length ? escolhido.secoes : SECOES_DE_CAPTACAO;
  return secoes.map((s) => ({
    ...novaSecao(s.tipo, novoId()),
    ...s,
    ...(s.opcoes ? { opcoes: s.opcoes.map((o) => ({ ...o })) } : {}),
  }));
}

/** As seções ainda são as da estrutura pronta do estilo, sem nada escrito pela pessoa? */
export function ehAEstruturaPronta(secoes: readonly SecaoDaPagina[], estilo: EstiloDaPagina) {
  const semId = (lista: readonly SecaoDaPagina[]) =>
    JSON.stringify(
      lista.map(({ id: _id, ...s }) => Object.entries(s).sort(([a], [b]) => (a < b ? -1 : 1))),
    );
  return semId(secoes) === semId(estruturaDoEstilo(estilo, () => ""));
}

/** O quiz já planejado em que a pessoa tirou a capa. Sem estrutura escrita, vale o padrão do estilo. */
export const semCapa = (estilo: string, secoes: readonly SecaoDaPagina[]) =>
  COM_CAPA_OPCIONAL.includes(estilo) && secoes.length > 0 && !secoes.some((s) => s.tipo === "capa");

/** A página tem a escolha do horário: pelo estilo ou por uma tela de agenda na estrutura. */
export const temAgenda = (estilo: string, secoes: readonly SecaoDaPagina[]) =>
  estilo === "agendamento" ||
  estilo === "typeform_agendamento" ||
  secoes.some((s) => s.tipo === "agenda");

const linhas = (rotulo: string, texto: string | undefined) =>
  texto?.trim() ? `   ${rotulo}: ${texto.trim().replace(/\n/g, "\n   ")}` : null;

export function estruturaEmTexto(secoes: readonly SecaoDaPagina[]): string {
  return secoes
    .map((s, i) => {
      const passo = TIPOS_DE_PASSO.includes(s.tipo);
      const perguntou = s.tipo === "pergunta" || s.tipo === "mensagem";
      const opcoes = temOpcoes(s) ? (s.opcoes ?? []).filter((o) => o.texto.trim()) : [];
      return [
        `${i + 1}. ${ROTULO_DA_SECAO[s.tipo]}${s.titulo.trim() ? `: ${s.titulo.trim()}` : ""}${
          s.modo ? ` [${s.modo === "exato" ? "texto exato" : "ideia"}]` : ""
        }`,
        passo ? null : `   Disposição: ${ROTULO_DA_DISPOSICAO[s.disposicao]}`,
        linhas(s.tipo === "pergunta" ? "Linha de apoio" : "Texto", s.texto),
        s.tipo === "capa" ? linhas("Para quem é (linha em itálico)", s.para_quem) : null,
        perguntou && s.resposta ? `   Resposta: ${ROTULO_DA_RESPOSTA[s.resposta]}` : null,
        ...opcoes.map(
          (o, n) =>
            `   ${String.fromCharCode(65 + n)}) ${o.texto.trim()}${o.fora ? " (não se encaixa no perfil: vai para a tela final dele)" : ""}`,
        ),
        temOpcoes(s) && opcoes.length === 0 ? "   Opções: escreva você." : null,
        linhas("Botão", s.botao),
        linhas(passo ? "Observações" : "Visual", s.visual),
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

type Base = Pick<PaginaCompleta, "name" | "code" | "url" | "objetivo" | "estrutura" | "tecnico"> & {
  /** O endereço do CRM que recebe os leads desta página. */
  recebe_leads?: string | null;
};

const contexto = (p: Base) =>
  [
    `Página: ${p.name}${p.code ? ` (${p.code})` : ""}`,
    p.url ? `Link: ${p.url}` : null,
    estiloEmTexto(
      p.tecnico.estilo,
      p.tecnico.detalhes_do_estilo,
      semCapa(p.tecnico.estilo, p.estrutura),
    ) || null,
    `Objetivo e público: ${p.objetivo.trim() || "[escreva para quem é a página e o que ela deve conseguir]"}`,
  ]
    .filter(Boolean)
    .join("\n");
const ESTRUTURA_MANDA =
  "A estrutura manda: respeite a ordem, não junte, não corte e não invente telas. [texto exato] = copie igual. [ideia] = escreva você a partir dela.\n\n";
const secoes = (p: Base) =>
  p.estrutura.length === 0
    ? "[monte as seções em Planejar a página]"
    : (p.estrutura.some((s) => s.modo) ? ESTRUTURA_MANDA : "") + estruturaEmTexto(p.estrutura);

/** Os arquivos de envio já com os endereços desta página. */
function envio(p: Base): string {
  return envioEmTexto({
    leads: p.recebe_leads || linkOuNada(p.tecnico.destino_dos_leads),
    agenda: temAgenda(p.tecnico.estilo, p.estrutura),
  });
}
const linkOuNada = (v: string | undefined) =>
  /^https:\/\/[^\s]+$/i.test(v?.trim() ?? "") ? v!.trim() : "";

const regras = (p: Base, ...partes: Parameters<typeof regrasDoEstilo>[1][]) =>
  partes
    .map((parte) => regrasDoEstilo(p.tecnico.estilo, parte, semCapa(p.tecnico.estilo, p.estrutura)))
    .join("");

export interface ModeloDePrompt {
  id: string;
  etapa: EtapaDoPrompt;
  titulo: string;
  montar: (p: Base) => string;
}

/** Os prompts prontos, já com o que está escrito na ficha. */
export const MODELOS_DE_PROMPT: ModeloDePrompt[] = [
  {
    id: "estrategia",
    etapa: "estrategia",
    titulo: "Estratégia e estrutura da página",
    montar: (p) => `Você é estrategista de páginas de captação de leads.

${contexto(p)}

Estrutura que já pensei:
${secoes(p)}${regras(p, "construir")}

Antes de escrever a página:
1. Diga em uma frase a promessa principal e por que a pessoa acreditaria nela.
2. Liste as 5 maiores objeções do público e em qual seção cada uma deve ser respondida.
3. Proponha a ordem das seções e o objetivo de cada uma. Aponte o que falta e o que sobra.
4. Diga qual é a única ação que a página pede.
Não invente números, depoimentos nem resultados: marque com [confirmar] o que eu preciso trazer.`,
  },
  {
    id: "design",
    etapa: "design",
    titulo: "Design system da página",
    montar: (p) => `Você é designer de interfaces. Monte o design system desta landing page.

${contexto(p)}

Marca: [cole as cores, fontes, logo e tom de voz da página Branding]
Referências de que gosto: [cole links ou descreva]${regras(p, "construir")}

Entregue:
1. Cores com código e o papel de cada uma, com contraste bom para leitura.
2. Fontes e tamanhos para celular e computador.
3. Espaçamentos, cantos, sombras e estilo das imagens.
4. Botões, campos, cartões e selos, com os estados normal, tocado, erro e desativado.
Pense primeiro no celular. Entregue como variáveis CSS prontas para usar.`,
  },
  {
    id: "textos",
    etapa: "textos",
    titulo: "Textos de cada seção",
    montar: (
      p,
    ) => `Você é copywriter de resposta direta. Escreva os textos desta página em português do Brasil.

${contexto(p)}

Estrutura:
${secoes(p)}${regras(p, "textos")}

Para cada seção, entregue título, texto e botão. No topo, dê 5 opções de título.
Frases curtas, linguagem de quem compra, sem exagero e sem termo técnico.
Não invente números nem depoimentos: marque com [confirmar] o que precisa de prova.`,
  },
  {
    id: "front",
    etapa: "front_end",
    titulo: "Construir a página, já ligada ao CRM",
    montar: (
      p,
    ) => `Você é desenvolvedor front-end. Construa esta landing page em HTML, CSS e o mínimo de JavaScript, para publicar no Cloudflare Pages a partir do GitHub. Entregue pronta para publicar.

${contexto(p)}
Repositório: ${p.tecnico.repositorio || "[link do GitHub]"}

Estrutura e textos:
${secoes(p)}

Design system: [cole as variáveis CSS]${regras(p, "construir", "dados", "eventos")}

Regras:
- Celular primeiro. Nota de velocidade acima de 90 no PageSpeed para celular.
- Imagens em WebP ou AVIF, com largura e altura definidas; só a imagem do topo carrega na hora.
- Acessível: contraste, textos alternativos, campos com rótulo e navegação pelo teclado.
- Scripts de rastreamento sem travar o carregamento.
- Título, descrição e imagem de compartilhamento preenchidos.

${envio(p)}

Entregue todos os arquivos completos, cada um com o caminho: index.html, ${temAgenda(p.tecnico.estilo, p.estrutura) ? "agendamento.html (se a agenda vier depois das perguntas), " : ""}obrigado.html, politica-de-privacidade.html, lead.js e a pasta functions. A pasta functions fica na raiz do repositório.
No fim, em português simples e um passo por vez, diga como publicar: subir no GitHub, criar o projeto no Cloudflare Pages ligado a esse repositório (sem comando de build e com a raiz como pasta de saída) e fazer um cadastro de teste. Avise que arrastar os arquivos para o painel do Cloudflare não serve, porque a pasta functions não funciona assim.
Liste também tudo que ficou para eu preencher.`,
  },
  {
    id: "back",
    etapa: "back_end",
    titulo: "Ligar ao CRM uma página que já existe",
    montar: (
      p,
    ) => `Você é desenvolvedor back-end. Esta landing page já existe: troque o envio do formulário dela para mandar o lead ao CRM, sem mudar o visual.

${contexto(p)}
Repositório: ${p.tecnico.repositorio || "[link do GitHub, ou cole o código da página]"}

${envio(p)}${regras(p, "dados", "eventos")}

Regras:
- Tire o envio antigo, para o lead não ir para dois lugares. Se ele também marcava horário ou avisava alguém, me diga antes de tirar.
- Telefone com máscara e aviso claro de erro.
- Botão travado enquanto envia.
- Entregue os arquivos completos, cada um com o caminho, e diga como testar.`,
  },
  {
    id: "revisao",
    etapa: "outro",
    titulo: "Revisão antes de publicar",
    montar: (p) => `Revise esta landing page antes de ir ao ar, como quem vai pagar pelo anúncio.

${contexto(p)}

Confira e me diga o que corrigir, do mais grave ao mais leve:
1. Em 5 segundos dá para entender o que é, para quem é e o que fazer?
2. Celular: texto legível, botões fáceis de tocar, nada cortado.
3. Velocidade: o que mais pesa e como resolver.
4. Formulário: envio certo, com erro, repetido, sem internet e abandonado depois do WhatsApp. O lead chega ao CRM em todos os que têm telefone?
5. Rastreamento: visita e cadastro contados uma única vez.
6. Promessas sem prova, erros de português e links quebrados.${regras(p, "conferir")}`,
  },
];
