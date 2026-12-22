import { z } from "zod";

import {
  documentoOuBlocosSchema,
  ehAnotacaoInterna,
  lerDocumento,
  type Documento,
  type NoDoDocumento,
} from "@/lib/anotacoes/documento";

/**
 * OS MODELOS DE ROTEIRO: estruturas prontas para começar uma peça. Cada etapa é uma Anotação (o que
 * fazer ali, que o cliente não vê) seguida de uma linha em branco, onde se escreve a fala. Assim o
 * roteiro preenchido chega limpo ao cliente, sem precisar apagar o modelo.
 *
 * Os PRONTOS moram aqui, iguais para todos; os da agência, em `conteudo_modelos_de_roteiro` (0729).
 */
export interface ModeloDeRoteiro {
  id: string;
  nome: string;
  descricao: string | null;
  blocos: Documento;
  /** O nome da empresa onde foi criado, quando não é a que está aberta: ali se usa, não se edita. */
  empresa: string | null;
}

interface Etapa {
  nome: string;
  tempo?: string;
  fazer: string;
  exemplo?: string;
}

const linha = (...content: NoDoDocumento[]): NoDoDocumento => ({ type: "paragraph", content });
const texto = (text: string, ...marks: string[]): NoDoDocumento => ({
  type: "text",
  text,
  ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}),
});

/** Uma etapa do roteiro: a Anotação com a orientação e a linha para escrever. */
export const etapa = ({ nome, tempo, fazer, exemplo }: Etapa): Documento => [
  {
    type: "callout",
    attrs: { icone: "📝", interna: true },
    content: [
      linha(texto(nome, "bold"), ...(tempo ? [texto(` · ${tempo}`)] : [])),
      linha(texto(fazer)),
      ...(exemplo ? [linha(texto(`Exemplo: “${exemplo}”`, "italic"))] : []),
    ],
  },
  { type: "paragraph" },
];

const pronto = (id: string, nome: string, descricao: string, etapas: Etapa[]): ModeloDeRoteiro => ({
  id,
  nome,
  descricao,
  blocos: etapas.flatMap(etapa),
  empresa: null,
});

export const MODELOS_PRONTOS: readonly ModeloDeRoteiro[] = [
  pronto(
    "pronto-gancho-retencao-recompensa",
    "Gancho, retenção e recompensa",
    "O esqueleto do vídeo curto que viraliza. Bom para alcance e para ensinar algo rápido.",
    [
      {
        nome: "Gancho",
        tempo: "0 a 3 segundos",
        fazer:
          "Prometa algo específico ou diga o contrário do que a pessoa espera. Sem saudação e sem se apresentar.",
        exemplo: "Você está jogando metade do seu anúncio no lixo e nem percebe.",
      },
      {
        nome: "Retenção",
        tempo: "3 a 25 segundos",
        fazer:
          "Abra uma dúvida e segure a resposta. Avance em passos curtos e mude a imagem a cada 2 ou 3 segundos.",
        exemplo: "São três erros, e o terceiro é o que mais custa caro.",
      },
      {
        nome: "Recompensa",
        tempo: "25 a 40 segundos",
        fazer:
          "Entregue o que o gancho prometeu, de forma clara. É aqui que a pessoa decide salvar ou enviar para alguém.",
      },
      {
        nome: "Chamada",
        tempo: "últimos 5 segundos",
        fazer: "Peça uma coisa só: salvar, enviar, comentar ou seguir.",
        exemplo: "Envie para quem cuida dos seus anúncios.",
      },
    ],
  ),
  pronto(
    "pronto-aida",
    "AIDA",
    "Atenção, Interesse, Desejo e Ação. Bom para vender e gerar contatos.",
    [
      {
        nome: "Atenção",
        tempo: "0 a 3 segundos",
        fazer: "Pare a rolagem com o problema ou o resultado que a pessoa mais quer.",
        exemplo: "Demorar para responder no WhatsApp está custando clientes para você.",
      },
      {
        nome: "Interesse",
        tempo: "3 a 15 segundos",
        fazer: "Mostre que é com ela: uma situação que ela reconhece, um número ou um fato.",
      },
      {
        nome: "Desejo",
        tempo: "15 a 35 segundos",
        fazer:
          "Mostre como fica depois de resolver. Use uma prova: resultado, depoimento ou antes e depois.",
      },
      {
        nome: "Ação",
        tempo: "últimos 5 segundos",
        fazer: "Diga o próximo passo, um só, e o que a pessoa ganha ao dar esse passo.",
        exemplo: "Comente QUERO e eu mando o passo a passo.",
      },
    ],
  ),
  pronto(
    "pronto-pas",
    "Problema, agitação e solução",
    "Também chamado de PAS. Bom para quem já sente a dor e ainda não agiu.",
    [
      {
        nome: "Problema",
        tempo: "0 a 5 segundos",
        fazer: "Diga o problema com as palavras que o cliente usa.",
        exemplo: "Sua agenda enche num mês e some no outro?",
      },
      {
        nome: "Agitação",
        tempo: "5 a 20 segundos",
        fazer:
          "Mostre o que acontece se nada mudar: o dinheiro, o tempo ou a oportunidade que se perde. Sem exagerar.",
      },
      {
        nome: "Solução",
        tempo: "20 a 40 segundos",
        fazer: "Apresente a saída e explique por que ela funciona, em até três passos.",
      },
      {
        nome: "Chamada",
        tempo: "últimos 5 segundos",
        fazer: "Convide para o próximo passo.",
        exemplo: "O link para agendar está na bio.",
      },
    ],
  ),
  pronto(
    "pronto-historia",
    "História com virada",
    "Bom para criar conexão, contar um caso de cliente ou os bastidores da marca.",
    [
      {
        nome: "Cena de abertura",
        tempo: "0 a 3 segundos",
        fazer: "Comece pelo momento mais tenso da história, não pelo começo dela.",
        exemplo: "Faltavam dois dias para fechar as portas quando o telefone tocou.",
      },
      {
        nome: "Contexto",
        tempo: "3 a 12 segundos",
        fazer: "Quem é a pessoa, o que ela queria e por que era importante. Só o necessário.",
      },
      {
        nome: "Conflito",
        tempo: "12 a 25 segundos",
        fazer: "O que deu errado e o que ela já tinha tentado.",
      },
      {
        nome: "Virada",
        tempo: "25 a 40 segundos",
        fazer: "A decisão ou descoberta que mudou tudo, e o resultado, com número se houver.",
      },
      {
        nome: "Lição e chamada",
        tempo: "últimos 8 segundos",
        fazer: "O que quem assiste leva para a própria vida, e um convite.",
        exemplo: "Se você está nesse ponto, me chame antes de desistir.",
      },
    ],
  ),
  pronto(
    "pronto-lista",
    "Lista: 3 erros ou 3 dicas",
    "Fácil de gravar e muito salvo. Funciona em vídeo e em carrossel, com um item por tela.",
    [
      {
        nome: "Gancho com número",
        tempo: "0 a 3 segundos",
        fazer: "Diga quantos itens são e para quem. Avise que o último é o mais importante.",
        exemplo: "3 erros que afastam cliente bom. O último quase todo mundo comete.",
      },
      {
        nome: "Item 1",
        fazer: "O erro ou a dica numa frase, e logo em seguida o que fazer.",
      },
      {
        nome: "Item 2",
        fazer: "Mantenha o mesmo formato do primeiro, para ficar fácil de seguir.",
      },
      {
        nome: "Item 3",
        fazer: "Guarde o mais forte para o fim: é ele que segura a pessoa até aqui.",
      },
      {
        nome: "Fechamento",
        tempo: "últimos 5 segundos",
        fazer: "Resuma em uma frase e peça para salvar.",
        exemplo: "Salve para conferir antes do próximo atendimento.",
      },
    ],
  ),
];

export const etapaEmBranco = (nome: string): Documento =>
  etapa({ nome, fazer: "Escreva aqui o que deve acontecer nesta etapa." });
/** O começo de um modelo novo: três etapas para renomear, repetir ou apagar. */
export const modeloEmBranco = (): Documento => ["Começo", "Meio", "Fim"].flatMap(etapaEmBranco);

/** O roteiro sem as falas: ficam as Anotações e os títulos, cada um com uma linha para escrever. */
export const soAsEtapas = (documento: Documento): Documento =>
  documento.flatMap((n) =>
    ehAnotacaoInterna(n) || n.type === "heading" ? [n, { type: "paragraph" }] : [],
  );

const campos = {
  nome: z.string().trim().min(1).max(120),
  descricao: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .transform((v) => v || null),
  blocos: documentoOuBlocosSchema,
};
export const novoModeloSchema = z
  .object({ ...campos, descricao: campos.descricao.default(null) })
  .strict();
export const edicaoDoModeloSchema = z
  .object(campos)
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0);
export type EntradaDoModelo = z.input<typeof novoModeloSchema>;

export const COLUNAS_DO_MODELO = "id, nome, descricao, blocos";

export function modeloDaLinha(
  l: Record<string, unknown>,
  empresa: string | null = null,
): ModeloDeRoteiro {
  const blocos = lerDocumento(l.blocos);
  return {
    id: String(l.id),
    nome: String(l.nome ?? ""),
    descricao: typeof l.descricao === "string" && l.descricao ? l.descricao : null,
    blocos: empresa === null ? blocos : semArquivos(blocos),
    empresa,
  };
}

/** O arquivo mora na empresa que o enviou: num modelo de outra empresa ele não abriria. */
function semArquivos(documento: Documento): Documento {
  return documento.flatMap((n): NoDoDocumento[] => {
    if ((n.type === "imagem" || n.type === "arquivo") && n.attrs?.path) return [];
    if (!Array.isArray(n.content)) return [n];
    const dentro = semArquivos(n.content);
    const vazio = dentro.length === 0 && n.content.length > 0;
    return [{ ...n, content: vazio ? [{ type: "paragraph" }] : dentro }];
  });
}

/** Os nomes das etapas (a primeira linha de cada Anotação), para mostrar o modelo sem abri-lo. */
export function etapasDoModelo(documento: Documento): string[] {
  const escrito = (n: NoDoDocumento): string =>
    n.type === "text" ? (n.text ?? "") : (n.content ?? []).map(escrito).join("");
  return documento.flatMap((n) => {
    if (n.type !== "callout" && n.type !== "heading") return [];
    const nome = escrito(n.type === "callout" ? (n.content?.[0] ?? n) : n)
      .split(" · ")[0]!
      .trim();
    return nome ? [nome.slice(0, 60)] : [];
  });
}
