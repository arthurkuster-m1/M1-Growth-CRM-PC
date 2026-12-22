/**
 * OS ESTUDOS DA ESTRATÉGIA — o catálogo e o prompt, PUROS. Cada estudo tem 3 modos: manual (a pessoa
 * escreve), com prompt (o app monta o prompt pronto para colar numa IA) e com IA (o app chama a IA da
 * agência e grava um RASCUNHO com a etiqueta "gerado por IA"). Nunca se publica sozinho.
 */
import type { CampoDoRaioX } from "./raio-x";

export const ESTUDOS = [
  {
    id: "funil",
    titulo: "Mapeamento do funil",
    instrucao:
      "Mapeie o funil de vendas deste cliente: etapas do primeiro contato até a venda e o pós-venda, o que acontece em cada etapa, quem é responsável, a métrica de cada etapa e onde o cliente provavelmente perde mais gente. Termine com os 3 gargalos mais prováveis e uma ação para cada um.",
  },
  {
    id: "persona",
    titulo: "Persona e cliente ideal",
    instrucao:
      "Descreva o cliente ideal (ICP) e 1 a 2 personas: perfil, dor principal, desejo, objeções, onde procura solução, o que o faz comprar e as palavras que ele usa. Separe o que vem dos dados do cliente do que é hipótese.",
  },
  {
    id: "concorrencia",
    titulo: "Concorrência",
    instrucao:
      "Analise a concorrência deste cliente: para cada concorrente informado, oferta, preço (se conhecido), promessa, pontos fortes e fracos. Depois indique a brecha de posicionamento que este cliente pode ocupar. Não invente dados: o que não for conhecido, marque como 'a confirmar'.",
    pesquisa: true,
  },
  {
    id: "mercado",
    titulo: "Complemento de mercado e nicho",
    instrucao:
      "Complemente o Raio-X com informações do nicho e do mercado deste cliente: tamanho e tendências do mercado, como os clientes costumam decidir, faixas de preço praticadas, canais que mais funcionam, sazonalidade e riscos. Cite a fonte de cada dado; sem fonte, marque como 'estimativa'.",
    pesquisa: true,
    etiqueta: "Sugerido pela IA",
  },
  {
    id: "cronograma",
    titulo: "Cronograma inicial",
    instrucao:
      "Proponha o cronograma inicial dos primeiros 90 dias: semana a semana, as ações em ordem de prioridade, com responsável sugerido (agência ou cliente). Priorize o que destrava a venda mais rápido dado o gargalo e a verba informados.",
  },
] as const;

export type EstudoId = (typeof ESTUDOS)[number]["id"];
export const IDS_DOS_ESTUDOS = ESTUDOS.map((e) => e.id) as [EstudoId, ...EstudoId[]];
export const MODOS_DO_ESTUDO = ["manual", "prompt", "ia"] as const;
export type ModoDoEstudo = (typeof MODOS_DO_ESTUDO)[number];

export const estudoPorId = (id: string) => ESTUDOS.find((e) => e.id === id);

/** O Raio-X no formato que vai no prompt: campo sem dado diz "não informado", a IA não inventa. */
function raioXParaPrompt(campos: readonly CampoDoRaioX[]): string {
  return campos
    .map((c) => `- ${c.rotulo}: ${c.valor?.replace(/\n/g, " / ") ?? "(não informado)"}`)
    .join("\n");
}

/** O prompt completo do estudo. Serve para colar numa IA (modo prompt) e para a chamada (modo IA). */
export function promptDoEstudo(
  id: EstudoId,
  campos: readonly CampoDoRaioX[],
  /** "colar": para a pessoa colar numa IA com internet; "ferramenta": a IA do app tem a busca; "nao": sem pesquisa. */
  pesquisa: "colar" | "ferramenta" | "nao" = "nao",
  /** Só no cronograma: a base calculada pelas regras do Guia (a IA só ajusta a prioridade). */
  base?: string,
): string {
  const e = ESTUDOS.find((x) => x.id === id)!;
  const links = linksDoTexto(campos.find((c) => c.chave === "concorrentes")?.valor ?? "");
  const secaoDePesquisa =
    "pesquisa" in e && e.pesquisa && pesquisa !== "nao"
      ? [
          "## Pesquisa na internet",
          pesquisa === "colar"
            ? "Antes de responder, pesquise na internet e cite as fontes (links)."
            : "Use a ferramenta de busca na web antes de responder e cite as fontes (links).",
          ...(links.length > 0
            ? ["Comece por estes links dos concorrentes:", ...links.map((l) => `- ${l}`)]
            : []),
          "",
        ]
      : [];
  return [
    "Você é um estrategista de marketing e vendas de uma assessoria. Responda em português do Brasil, em Markdown, objetivo e prático.",
    "",
    `# Estudo: ${e.titulo}`,
    e.instrucao,
    "",
    "## Dados do cliente (Raio-X)",
    raioXParaPrompt(campos),
    "",
    ...secaoDePesquisa,
    ...(id === "cronograma" && base?.trim()
      ? [
          "## Cronograma base (calculado pelas regras do Guia)",
          base.trim(),
          "",
          "Use este cronograma como base. Você pode AJUSTAR a prioridade e a ordem das ações e explicar por quê, mas não remova nem invente ações.",
          "",
        ]
      : []),
    "Regras: use SÓ os dados acima; não invente números nem fatos; o que for suposição, rotule como 'hipótese'.",
  ].join("\n");
}

/** Os endereços (http/https ou www.) que aparecem num texto, sem repetir e no máximo 10. */
export function linksDoTexto(texto: string): string[] {
  const achados = texto.match(/(?:https?:\/\/|www\.)[^\s,;)]+/gi) ?? [];
  return [...new Set(achados.map((l) => l.replace(/[.]+$/, "")))].slice(0, 10);
}

/** O estudo pode usar a pesquisa na web? */
export const estudoPesquisa = (id: string): boolean => {
  const e = estudoPorId(id);
  return !!e && "pesquisa" in e && e.pesquisa === true;
};

/** A etiqueta que acompanha todo texto escrito pela IA ("Sugerido pela IA" no complemento de mercado). */
export function etiquetaDaIa(geradoEm: string, id?: EstudoId): string {
  const d = new Date(geradoEm);
  const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const e = id ? estudoPorId(id) : undefined;
  if (e && "etiqueta" in e) return `${e.etiqueta} em ${data}`;
  return `Rascunho gerado por IA em ${data}`;
}

/** Os modelos padrão por provedor (a agência pode trocar depois, por ora um fixo). */
export const MODELO_PADRAO: Record<string, string> = {
  anthropic: "claude-sonnet-5-5",
  openai: "gpt-4.1",
  google: "gemini-3.8-flash",
  openrouter: "anthropic/claude-sonnet-5",
};
