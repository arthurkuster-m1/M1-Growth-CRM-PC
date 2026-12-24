import type {
  Disposicao,
  EtapaDoPrompt,
  PaginaCompleta,
  SecaoDaPagina,
  TipoDeSecao,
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
  livre: "Seção livre",
};

export const ROTULO_DA_DISPOSICAO: Record<Disposicao, string> = {
  centro: "Tudo no centro",
  imagem_direita: "Imagem à direita",
  imagem_esquerda: "Imagem à esquerda",
  cartoes: "Em cartões",
};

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

const DA_CAPTACAO: [TipoDeSecao, Disposicao][] = [
  ["topo", "imagem_direita"],
  ["dor", "centro"],
  ["beneficios", "cartoes"],
  ["como_funciona", "cartoes"],
  ["prova", "cartoes"],
  ["oferta", "centro"],
  ["perguntas", "centro"],
  ["formulario", "centro"],
  ["rodape", "centro"],
];
/** A ordem mais usada numa página de captação de leads. */
export const estruturaDeCaptacao = (novoId: () => string): SecaoDaPagina[] =>
  DA_CAPTACAO.map(([tipo, disposicao]) => novaSecao(tipo, novoId(), disposicao));

export function estruturaEmTexto(secoes: readonly SecaoDaPagina[]): string {
  return secoes
    .map((s, i) =>
      [
        `${i + 1}. ${ROTULO_DA_SECAO[s.tipo]}${s.titulo.trim() ? `: ${s.titulo.trim()}` : ""}`,
        `   Disposição: ${ROTULO_DA_DISPOSICAO[s.disposicao]}`,
        s.texto.trim() ? `   Texto: ${s.texto.trim().replace(/\n/g, "\n   ")}` : null,
        s.visual.trim() ? `   Visual: ${s.visual.trim().replace(/\n/g, "\n   ")}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}

type Base = Pick<PaginaCompleta, "name" | "code" | "url" | "objetivo" | "estrutura" | "tecnico">;

const contexto = (p: Base) =>
  [
    `Página: ${p.name}${p.code ? ` (${p.code})` : ""}`,
    p.url ? `Link: ${p.url}` : null,
    `Objetivo e público: ${p.objetivo.trim() || "[escreva para quem é a página e o que ela deve conseguir]"}`,
  ]
    .filter(Boolean)
    .join("\n");
const secoes = (p: Base) =>
  p.estrutura.length > 0 ? estruturaEmTexto(p.estrutura) : "[monte as seções em Planejar a página]";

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
${secoes(p)}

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
Referências de que gosto: [cole links ou descreva]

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
${secoes(p)}

Para cada seção, entregue título, texto e botão. No topo, dê 5 opções de título.
Frases curtas, linguagem de quem compra, sem exagero e sem termo técnico.
Não invente números nem depoimentos: marque com [confirmar] o que precisa de prova.`,
  },
  {
    id: "front",
    etapa: "front_end",
    titulo: "Construir a página",
    montar: (
      p,
    ) => `Você é desenvolvedor front-end. Construa esta landing page em HTML, CSS e o mínimo de JavaScript, para publicar no Cloudflare Pages.

${contexto(p)}
Repositório: ${p.tecnico.repositorio || "[link do GitHub]"}

Estrutura e textos:
${secoes(p)}

Design system: [cole as variáveis CSS]

Regras:
- Celular primeiro. Nota de velocidade acima de 90 no PageSpeed para celular.
- Imagens em WebP ou AVIF, com largura e altura definidas; só a imagem do topo carrega na hora.
- Acessível: contraste, textos alternativos, campos com rótulo e navegação pelo teclado.
- Scripts de rastreamento sem travar o carregamento.
- Título, descrição e imagem de compartilhamento preenchidos.`,
  },
  {
    id: "back",
    etapa: "back_end",
    titulo: "Formulário mandando o lead para o CRM",
    montar: (
      p,
    ) => `Você é desenvolvedor back-end. Faça o formulário desta landing page mandar o lead para o CRM.

${contexto(p)}
Destino dos leads: ${p.tecnico.destino_dos_leads || "[endereço de entrada de leads da campanha no CRM]"}

O envio é um POST em JSON, neste formato:
{
  "external_id": "id-unico-do-envio",
  "lead": { "nome": "Ana Souza", "telefone": "11912345678", "email": "ana@exemplo.com" },
  "respostas": { "pergunta": "resposta" },
  "utm": { "source": "", "medium": "", "campaign": "", "content": "", "term": "" },
  "page_url": "${p.url || "https://…"}"
}

Regras:
- O endereço do CRM é secreto: guarde como variável de ambiente numa função do servidor (Cloudflare Pages Functions), nunca no código da página.
- Guarde as UTMs da chegada e mande junto com o lead.
- Sempre mande "page_url": é por ele que o CRM sabe de qual página o lead veio.
- Nome e telefone obrigatórios, com máscara e aviso claro de erro.
- Se o envio falhar, tente de novo com o mesmo "external_id" e não perca o que a pessoa digitou.
- Proteja contra robôs sem atrapalhar quem é de verdade.`,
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
4. Formulário: envio certo, envio com erro, envio repetido e sem internet.
5. Rastreamento: visita e cadastro contados uma única vez.
6. Promessas sem prova, erros de português e links quebrados.`,
  },
];
