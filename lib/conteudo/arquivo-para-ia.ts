/**
 * O ARQUIVO DA PEÇA (.md) que a pessoa baixa e entrega para uma IA executar: gerar a animação, montar
 * a arte ou editar o vídeo gravado. O roteiro, a legenda e as anotações saem separados, e o próprio
 * arquivo explica à IA o que é fala e o que é recado de produção.
 */
import {
  codigoDaPeca,
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  opcaoDe,
  type Peca,
  type ProducaoDaPeca,
} from "@/lib/conteudo/pecas";
import { ehAnotacao, type Bloco } from "@/lib/marketing/blocos";
import { textoDaPagina } from "@/lib/marketing/texto-estruturado";

export const PRODUCAO: Record<ProducaoDaPeca, { rotulo: string; pedido: string }> = {
  gravado: {
    rotulo: "Vídeo gravado, para a IA editar",
    pedido:
      "Edite o vídeo gravado que vai junto com este arquivo. Use o roteiro como referência do que é dito e da ordem: corte erros, repetições e silêncios, e aplique cada anotação no trecho em que ela aparece. Não troque nem invente falas.",
  },
  animacao: {
    rotulo: "Animação ou motion",
    pedido:
      "Crie um vídeo de animação (motion graphics) a partir do roteiro. Cada anotação descreve o que aparece na tela no trecho em que ela está.",
  },
  video_3d: {
    rotulo: "Vídeo 3D",
    pedido:
      "Crie um vídeo em animação 3D a partir do roteiro. Cada anotação descreve a cena, a câmera ou o movimento do trecho em que ela está.",
  },
  video_ia: {
    rotulo: "Vídeo gerado por IA",
    pedido:
      "Gere o vídeo a partir do roteiro, cena por cena. Cada anotação descreve o que aparece no trecho em que ela está.",
  },
  arte: {
    rotulo: "Arte ou carrossel",
    pedido:
      "Crie a arte a partir do roteiro, que é o texto que vai escrito nela (num carrossel, siga a divisão em cards). As anotações descrevem o visual e não são escritas na arte.",
  },
};
const SEM_PRODUCAO =
  "Produza esta peça a partir do roteiro. As anotações descrevem como fazer e não fazem parte do texto.";

const ANOTACAO = "[ANOTAÇÃO]";

function roteiroEmTexto(blocos: readonly Bloco[]): string {
  return blocos
    .map((b) => {
      if (ehAnotacao(b) && b.tipo === "destaque") {
        return b.texto.trim()
          ? b.texto
              .trim()
              .split("\n")
              .map((l, i) => `> ${i === 0 ? `${ANOTACAO} ` : ""}${l}`)
              .join("\n")
          : "";
      }
      if (b.tipo === "imagem") {
        return `> ${ANOTACAO} Aqui entra uma imagem${b.legenda ? `: ${b.legenda}` : ""} (envie o arquivo junto).`;
      }
      return textoDaPagina([b]).texto.trim();
    })
    .filter(Boolean)
    .join("\n\n");
}

export interface ContextoDaPeca {
  /** A frase do gancho escolhido no Playbook. */
  gancho?: string | null;
  /** O que a linha editorial prova da marca. */
  atributoDaLinha?: string | null;
  /** O recado que vale para todas as peças (Configurações). */
  instrucoesPadrao?: string | null;
}

export function arquivoDaPeca(peca: Peca, contexto: ContextoDaPeca = {}): string {
  const { gancho, atributoDaLinha, instrucoesPadrao } = contexto;
  const roteiro = roteiroEmTexto(peca.blocos);
  const imagens = peca.criativos.filter((c) => c.tipo === "imagem").length;
  const videos = peca.criativos.flatMap((c) => (c.tipo === "video" ? [c.url] : []));
  const dados = [
    ["ID", codigoDaPeca(peca)],
    ["Formato", opcaoDe(OPCOES_DE_FORMATO, peca.formato)?.rotulo],
    ["Feito como", peca.producao ? PRODUCAO[peca.producao].rotulo : null],
    ["Redes", peca.canais.map((c) => opcaoDe(OPCOES_DE_CANAL, c)?.rotulo).join(", ")],
    [
      "Linha editorial",
      peca.linha_editorial &&
        `${peca.linha_editorial}${atributoDaLinha ? ` (${atributoDaLinha})` : ""}`,
    ],
    ["Data prevista", peca.data_prevista?.split("-").reverse().join("/")],
  ].flatMap(([r, v]) => (v ? [`- ${r}: ${v}`] : []));
  const secao = (titulo: string, corpo: string | null | undefined) =>
    corpo?.trim() ? `## ${titulo}\n\n${corpo.trim()}` : "";
  return (
    [
      `# ${codigoDaPeca(peca)} · ${peca.titulo}`,
      secao("O que fazer", peca.producao ? PRODUCAO[peca.producao].pedido : SEM_PRODUCAO),
      secao(
        "Como ler este arquivo",
        [
          `- **Roteiro** é o que é dito ou aparece escrito na peça.`,
          `- As linhas que começam com \`> ${ANOTACAO}\` são instruções de produção para aquele trecho. **Não são fala nem texto da peça**: nunca narre, legende ou escreva o conteúdo delas.`,
          `- **Legenda** é o texto do post na rede social. Não entra no vídeo nem na arte.`,
          `- Se faltar alguma informação ou arquivo, pergunte antes de inventar.`,
        ].join("\n"),
      ),
      secao("Dados da peça", dados.join("\n")),
      secao("Instruções da marca (valem para todas as peças)", instrucoesPadrao),
      secao("Instruções desta peça", peca.instrucoes),
      secao("Gancho (os 3 primeiros segundos)", gancho),
      secao("Roteiro", roteiro || "_Ainda sem roteiro._"),
      secao("Legenda (texto do post)", peca.legenda),
      secao(
        "Arquivos de referência",
        [
          imagens > 0
            ? `- ${imagens} ${imagens === 1 ? "imagem, enviada" : "imagens, enviadas"} junto com este arquivo.`
            : "",
          ...videos.map((u) => `- Vídeo: ${u}`),
        ]
          .filter(Boolean)
          .join("\n"),
      ),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}

/** "VC-0014-cinco-erros-que-fazem.md": o ID na frente, e um pedaço curto do título. */
export function nomeDoArquivo(peca: Peca): string {
  const titulo = peca.titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-|-$/g, "");
  return `${codigoDaPeca(peca)}${titulo ? `-${titulo}` : ""}.md`;
}
