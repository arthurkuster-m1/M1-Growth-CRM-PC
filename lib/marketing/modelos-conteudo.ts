import type { Bloco } from "@/lib/marketing/blocos";

/**
 * O modelo do PLAYBOOK DE CONTEÚDO, com as mesmas seções do playbook do cofre da agência.
 *
 * A tabela de linhas editoriais é a PRIMEIRA da página e a coluna "Linha" é a primeira dela: é
 * dali que o Banco de Pautas e as peças vão tirar a lista de linhas para escolher.
 */
type NovoId = () => string;

export const COLUNAS_DAS_LINHAS_EDITORIAIS = [
  "Linha",
  "Atributo da marca que prova",
  "Objetivo",
  "Formatos",
];

const titulo = (id: string, texto: string): Bloco => ({ id, tipo: "titulo", nivel: 1, texto });
const texto = (id: string, conteudo: string): Bloco => ({ id, tipo: "texto", texto: conteudo });
const tabela = (id: string, colunas: string[], linhas: string[][]): Bloco => ({
  id,
  tipo: "tabela",
  colunas,
  linhas,
});

export function playbookDeConteudo(n: NovoId): Bloco[] {
  return [
    titulo(n(), "Linhas editoriais"),
    texto(n(), "Os assuntos fixos da marca. Cada linha existe para provar um atributo dela."),
    tabela(n(), COLUNAS_DAS_LINHAS_EDITORIAIS, [
      ["Linha 1", "O que ela prova", "Atrair, aquecer ou vender", "Vídeo curto, carrossel"],
      ["Linha 2", "", "", ""],
      ["Linha 3", "", "", ""],
    ]),
    titulo(n(), "Formatos"),
    tabela(
      n(),
      ["Formato", "Quando usar", "Redes"],
      [
        ["Vídeo curto", "", ""],
        ["Vídeo longo", "", ""],
        ["Carrossel", "", ""],
        ["Imagem", "", ""],
        ["Texto", "", ""],
        ["Stories", "", ""],
      ],
    ),
    titulo(n(), "Ganchos que funcionam"),
    texto(n(), "Só entra gancho que já deu resultado, com o link da peça que prova."),
    tabela(
      n(),
      ["Gancho", "Linha", "Resultado", "Link"],
      [
        ["", "", "", ""],
        ["", "", "", ""],
      ],
    ),
    titulo(n(), "Grade da semana"),
    tabela(
      n(),
      ["Dia", "Linha", "Formato", "Redes"],
      [
        ["Segunda", "", "", ""],
        ["Terça", "", "", ""],
        ["Quarta", "", "", ""],
        ["Quinta", "", "", ""],
        ["Sexta", "", "", ""],
        ["Sábado", "", "", ""],
        ["Domingo", "", "", ""],
      ],
    ),
    titulo(n(), "Indicadores"),
    texto(n(), "Os números que dizem se o conteúdo funciona, medidos em 24 horas e em 7 dias."),
    tabela(
      n(),
      ["Indicador", "Meta em 24 h", "Meta em 7 dias"],
      [
        ["Alcance", "", ""],
        ["Salvamentos", "", ""],
        ["Engajamento", "", ""],
      ],
    ),
  ];
}
