/**
 * AS TAREFAS QUE A FASE GERA — funções PURAS: de cada ação da trilha que ainda não está pronta sai
 * uma tarefa em Tarefas, com título, descrição (onde fazer e a checklist das configurações), prazo e
 * quem faz. A mesma conta alimenta a prévia da tela e a rota que cria, para as duas nunca divergirem.
 *
 * O que não gera tarefa: ação que já gerou a dela e ação "quando houver demanda" (não tem data), a
 * não ser que a pessoa a escolha: aí nasce sem prazo.
 * Ação que se repete gera só a PRIMEIRA vez (o prazo é o fim do primeiro período); o ritmo vai na
 * descrição. As repetições seguintes ficam para uma etapa própria: os modelos de tarefa do app só
 * repetem por dia, semana ou mês, e há no máximo 60 por empresa.
 */
import {
  acaoPorId,
  NOME_DA_AREA,
  NOME_DA_FASE,
  type FaseDaTrilha,
  type Recorrencia,
} from "./trilha";
import {
  somarDias,
  tarefasDaFase,
  type ContextoDaTrilha,
  type TarefaGerada,
} from "./trilha-calculos";

/** Quantos dias dura um período de cada ritmo (a primeira vez vence no fim dele). */
export const DIAS_DO_RITMO: Record<Recorrencia, number> = {
  semanal: 7,
  quinzenal: 14,
  mensal: 30,
  trimestral: 91,
  semestral: 182,
};

export const ROTULO_DO_RITMO: Record<Recorrencia, string> = {
  semanal: "toda semana",
  quinzenal: "a cada 2 semanas",
  mensal: "todo mês",
  trimestral: "todo trimestre",
  semestral: "a cada 6 meses",
};

export interface TarefaParaCriar {
  acaoId: string;
  titulo: string;
  descricao: string;
  /** YYYY-MM-DD: o fim da janela, ou o fim do primeiro período do que se repete. Nulo = sem prazo. */
  prazo: string | null;
  /** Quem faz, no vocabulário do Cronograma. "Agência e cliente" fica sem lado. */
  lado: "agencia" | "cliente" | null;
  ritmo: Recorrencia | null;
}

function descricaoDa(t: TarefaGerada, fase: FaseDaTrilha, ritmo: Recorrencia | null): string {
  const acao = acaoPorId(t.acaoId);
  const linhas = [`Fase ${fase} · ${NOME_DA_FASE[fase]} · ${NOME_DA_AREA[t.area]}`];
  if (acao?.dica) linhas.push("", acao.dica);
  if (acao?.onde) linhas.push("", `Onde fazer: ${acao.onde}`);
  if (ritmo) {
    linhas.push(
      "",
      `Esta ação se repete ${ROTULO_DO_RITMO[ritmo]}. Esta é a primeira vez; as próximas voltam depois de concluída.`,
    );
  }
  if (t.checklist.length > 0) {
    linhas.push("", "Configurações no app:", ...t.checklist.map((c) => `☐ ${c}`));
  }
  linhas.push("", `Ação ${t.acaoId} da trilha do Guia.`);
  return linhas.join("\n");
}

/** Uma tarefa da fase → o que gravar (o prazo é nulo no que é sob demanda). */
export function tarefaParaCriar(t: TarefaGerada, fase: FaseDaTrilha): TarefaParaCriar {
  const ritmo = t.recorrencia?.ritmo ?? null;
  const prazo =
    t.prazo ??
    (t.recorrencia ? somarDias(t.recorrencia.desde, DIAS_DO_RITMO[t.recorrencia.ritmo]) : null);
  const lado = t.quem === "agencia" || t.quem === "cliente" ? t.quem : null;
  return {
    acaoId: t.acaoId,
    titulo: t.titulo.slice(0, 255),
    descricao: descricaoDa(t, fase, ritmo),
    prazo,
    lado,
    ritmo,
  };
}

export interface PrevisaoDaFase {
  /** O que seria criado agora, na ordem da trilha. */
  criar: TarefaParaCriar[];
  /** Ações pendentes que já têm tarefa (não duplica). */
  jaTemTarefa: number;
  /** Ações pendentes "quando houver demanda": só geram tarefa se a pessoa escolher. */
  semData: TarefaParaCriar[];
}

/**
 * O que a fase cria. `jaTemTarefa` são os ids de ação que já têm tarefa; `somente`, se vier, limita às
 * ações escolhidas na tela. Ação pronta (marcada ou detectada) não gera tarefa, a não ser com `avulsa`
 * (a pessoa pediu a tarefa daquela ação, e só dela).
 */
export function previsaoDaFase(
  fase: FaseDaTrilha,
  ctx: ContextoDaTrilha,
  inicio: string,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string>,
  jaTemTarefa: ReadonlySet<string>,
  somente?: ReadonlySet<string>,
  avulsa = false,
): PrevisaoDaFase {
  const pendentes = tarefasDaFase(fase, ctx, inicio, feitas, passosFeitos, avulsa).filter(
    (t) => !somente || somente.has(t.acaoId),
  );
  const criar: TarefaParaCriar[] = [];
  let ja = 0;
  const semData: TarefaParaCriar[] = [];
  for (const t of pendentes) {
    if (jaTemTarefa.has(t.acaoId)) {
      ja++;
      continue;
    }
    const nova = tarefaParaCriar(t, fase);
    if (nova.prazo !== null || somente) criar.push(nova);
    else semData.push(nova);
  }
  return { criar, jaTemTarefa: ja, semData };
}
