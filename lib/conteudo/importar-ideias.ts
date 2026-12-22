/**
 * IMPORTAR IDEIAS EM MASSA: lê a tabela que a IA devolveu (Markdown, planilha colada ou CSV) ou uma
 * lista simples, uma ideia por linha. O que não couber num campo vai para a descrição: nada se perde.
 */
import { parseCsv } from "@/lib/contacts/csv";
import {
  importacaoDeIdeiasSchema,
  MAXIMO_DE_IDEIAS,
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  OPCOES_DE_ORIGEM,
  OPCOES_DE_PRIORIDADE,
  type FormatoDaPeca,
  type IdeiaImportada,
} from "@/lib/conteudo/pecas";
import {
  canaisDe,
  formatosDe,
  limpo,
  tabelasDoTexto,
  type TabelaLida,
} from "@/lib/conteudo/playbook";

export interface LeituraDasIdeias {
  ideias: IdeiaImportada[];
  /** Linhas editoriais que ainda não estão no Playbook (entram junto). */
  linhasNovas: string[];
  /** Já estavam no app, ou vieram repetidas: ficam de fora. */
  repetidas: number;
  /** Passaram do máximo por vez. */
  sobraram: number;
}

const COLUNAS = {
  titulo: /^(titulo|ideia|tema|conteudo|pauta|assunto)s?$/,
  linha: /^(linhas?( editoria(l|is))?|pilar)$/,
  formato: /^formatos?$/,
  redes: /^(redes?( socia(l|is))?|cana(l|is))$/,
  origem: /^origem$/,
  prioridade: /^prioridade$/,
  data: /^data( prevista)?$/,
  descricao: /^(descricao|resumo|detalhes?|observac(ao|oes)|angulo)$/,
  roteiro: /^(roteiro|texto|copy)$/,
  legenda: /^legenda$/,
} as const;
type Coluna = keyof typeof COLUNAS;

/** Como as pessoas (e as IAs) costumam chamar os formatos. */
const APELIDOS: Record<string, FormatoDaPeca> = {
  reel: "video_curto",
  reels: "video_curto",
  short: "video_curto",
  shorts: "video_curto",
  video: "video_curto",
  carrosseis: "carrossel",
  post: "imagem",
  "post unico": "imagem",
  "imagem unica": "imagem",
  estatico: "imagem",
  artigo: "texto",
  story: "stories",
};

const achar = <T extends string>(
  opcoes: readonly { id: T; rotulo: string }[],
  texto: string,
): T | null => opcoes.find((o) => limpo(o.rotulo) === limpo(texto))?.id ?? null;

function dataDe(texto: string): string | null {
  const br = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = br ? `${br[3]}-${br[2]!.padStart(2, "0")}-${br[1]!.padStart(2, "0")}` : texto;
  const d = new Date(`${iso}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) &&
    !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === iso
    ? iso
    : null;
}

const colunaDe = (nome: string): Coluna | undefined =>
  (Object.keys(COLUNAS) as Coluna[]).find((c) => COLUNAS[c].test(limpo(nome.replace(/\*/g, ""))));
const temTitulo = (colunas: readonly string[]) => colunas.some((c) => colunaDe(c) === "titulo");

/** A tabela do texto; sem nenhuma com coluna de título, uma lista com uma ideia por linha. */
function tabelasDe(texto: string): TabelaLida[] {
  const comBarras = tabelasDoTexto(texto).filter((t) => temTitulo(t.colunas));
  if (comBarras.length > 0) return comBarras;
  const [colunas, ...linhas] = parseCsv(texto.trim());
  if (colunas && colunas.length > 1 && temTitulo(colunas)) return [{ colunas, linhas }];
  return [
    {
      colunas: ["Título"],
      linhas: texto
        .split(/\r?\n/)
        .map((l) =>
          l
            .replace(/\*\*|__|`/g, "")
            .trim()
            .replace(/^([-*•]|\d+[.)])\s+/, "")
            .trim(),
        )
        .filter((l) => l && !l.startsWith("#") && colunaDe(l) !== "titulo")
        .map((l) => [l]),
    },
  ];
}

export function lerIdeias(
  texto: string,
  linhasDoPlaybook: readonly string[] = [],
  titulosExistentes: readonly string[] = [],
): LeituraDasIdeias {
  const vistos = new Set(titulosExistentes.map(limpo));
  const linhas = new Map(linhasDoPlaybook.map((l) => [limpo(l), l]));
  const saida: LeituraDasIdeias = { ideias: [], linhasNovas: [], repetidas: 0, sobraram: 0 };
  if (!texto.trim()) return saida;
  for (const tabela of tabelasDe(texto)) {
    const colunas = tabela.colunas.map(colunaDe);
    for (const celulas of tabela.linhas) {
      const v = (c: Coluna) => {
        const i = colunas.indexOf(c);
        return i < 0 ? "" : (celulas[i] ?? "").replace(/<br\s*\/?>/gi, "\n").trim();
      };
      const titulo = v("titulo").replace(/\s+/g, " ");
      if (!titulo) continue;
      if (vistos.has(limpo(titulo))) {
        saida.repetidas++;
        continue;
      }
      if (saida.ideias.length >= MAXIMO_DE_IDEIAS) {
        saida.sobraram++;
        continue;
      }
      const formato = formatosDe(v("formato"))[0] ?? APELIDOS[limpo(v("formato"))] ?? null;
      const canais = canaisDe(v("redes"));
      const origem = achar(OPCOES_DE_ORIGEM, v("origem"));
      const prioridade = achar(OPCOES_DE_PRIORIDADE, v("prioridade"));
      const data_prevista = dataDe(v("data"));
      const semLugar = (rotulo: string, c: Coluna, achou: boolean) =>
        v(c) && !achou && !/^[-–—]$/.test(v(c)) ? `${rotulo}: ${v(c)}` : "";
      const notas = [
        titulo.length > 255 ? titulo : "",
        v("descricao"),
        semLugar("Formato", "formato", formato !== null),
        semLugar("Redes", "redes", canais.length > 0),
        semLugar("Origem", "origem", origem !== null),
        semLugar("Prioridade", "prioridade", prioridade !== null),
        semLugar("Data", "data", data_prevista !== null),
        // coluna que o app não conhece
        ...tabela.colunas.map((nome, i) =>
          colunas[i] === undefined && nome.trim() && !/^(#|n[ºo°]?|id)$/i.test(nome.trim())
            ? celulas[i]?.trim()
              ? `${nome.trim()}: ${celulas[i]!.trim()}`
              : ""
            : "",
        ),
      ].filter(Boolean);
      const nomeDaLinha = /^[-–—]$/.test(v("linha")) ? "" : v("linha").slice(0, 120).trim();
      let linha_editorial: string | null = null;
      if (nomeDaLinha) {
        linha_editorial = linhas.get(limpo(nomeDaLinha)) ?? null;
        if (!linha_editorial) {
          linha_editorial = nomeDaLinha;
          linhas.set(limpo(nomeDaLinha), nomeDaLinha);
          saida.linhasNovas.push(nomeDaLinha);
        }
      }
      const ideia: IdeiaImportada = {
        titulo: titulo.slice(0, 255),
        formato,
        canais,
        linha_editorial,
        origem,
        prioridade,
        data_prevista,
        legenda: v("legenda").slice(0, 10_000) || null,
        blocos: [
          // a descrição é um recado de produção, não o que vai ser dito no vídeo
          ...(notas.length > 0
            ? [
                {
                  id: "notas",
                  tipo: "destaque" as const,
                  tom: "anotacao" as const,
                  texto: notas.join("\n").slice(0, 5000),
                },
              ]
            : []),
          ...(v("roteiro")
            ? [{ id: "roteiro", tipo: "texto" as const, texto: v("roteiro").slice(0, 5000) }]
            : []),
        ],
      };
      if (!importacaoDeIdeiasSchema.safeParse({ ideias: [ideia] }).success) continue;
      vistos.add(limpo(titulo));
      saida.ideias.push(ideia);
    }
  }
  return saida;
}

const nomes = (opcoes: readonly { rotulo: string }[]) => opcoes.map((o) => o.rotulo).join(", ");

/** O pedido pronto para colar na IA: ela devolve uma tabela que este app sabe ler. */
export function pedidoDeIdeias({
  linhas,
  canais,
  comRoteiro = false,
}: {
  linhas: readonly { nome: string; atributo?: string | null }[];
  canais: readonly string[];
  /** Pede a peça quase pronta: roteiro e legenda em cada linha. */
  comRoteiro?: boolean;
}): string {
  return `Crie ${comRoteiro ? "[7] conteúdos prontos para gravar" : "[30] ideias de conteúdo"} para redes sociais sobre [tema], para [público].
Se você tiver a minha marca e o meu playbook de conteúdo (no cofre), siga o tom de voz e use só o que está lá.

Responda só com uma tabela em Markdown, dentro de um bloco de código, uma ${comRoteiro ? "peça" : "ideia"} por linha, com estas colunas, nesta ordem:

| Título | Linha editorial | Formato | Redes | Origem | Prioridade | Descrição |${comRoteiro ? " Roteiro | Legenda |" : ""}
|---|---|---|---|---|---|---|${comRoteiro ? "---|---|" : ""}

Regras:
- Título: curto e específico, até 120 caracteres. Não repita ideias.
- Linha editorial: ${
    linhas.length > 0
      ? `use exatamente um destes nomes: ${linhas.map((l) => l.nome).join("; ")}.`
      : "o tema fixo a que a ideia pertence."
  }${linhas
    .filter((l) => l.atributo)
    .map((l) => `\n  - ${l.nome}: ${l.atributo}`)
    .join("")}
- Formato: um destes: ${nomes(OPCOES_DE_FORMATO)}.
- Redes: uma ou mais, separadas por vírgula: ${nomes(OPCOES_DE_CANAL.filter((c) => canais.includes(c.id)))}.
- Origem: um destes: ${nomes(OPCOES_DE_ORIGEM)}. Na dúvida, Agência.
- Prioridade: ${nomes(OPCOES_DE_PRIORIDADE)}.
- Descrição: em uma ou duas frases, o ângulo e o que acontece na peça.${
    comRoteiro
      ? `
- Roteiro: o texto completo, até 3.000 caracteres. A primeira frase é o gancho. No carrossel, um trecho por card ("Card 1:", "Card 2:").
- Legenda: pronta para publicar, até 2.200 caracteres.
- Indicação de cena, de arte ou de edição vai na Descrição, que o cliente não vê. Nunca no Roteiro nem na Legenda.
- Para pular linha dentro do Roteiro e da Legenda, escreva <br>.`
      : ""
  }
- Não use o caractere | dentro das células e não quebre linhas dentro delas.
- Não invente números, provas nem depoimentos.`;
}
