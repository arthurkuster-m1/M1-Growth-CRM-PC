/**
 * O BANCO ÚNICO DE TAREFAS da agência: filtrar, agrupar, ordenar e contar as tarefas de todos os clientes numa lista só.
 * Puro (sem React e sem rede): o relógio e o fuso entram como parâmetro.
 */
import { chaveDoDia, somarDias } from "@/lib/inicio/datas";
import { estaEncerrada, type PrioridadeDaTarefa, type Tarefa } from "@/lib/tarefas/tipos";

export interface ClienteDasTarefas {
  id: string;
  name: string;
  cor: string;
  /** Membro do cliente (e não só super-admin): pode abrir a tarefa por inteiro, com as propriedades do cliente. */
  membro: boolean;
}

export const FAIXAS = [
  "atrasadas",
  "hoje",
  "amanha",
  "semana",
  "depois",
  "sem_prazo",
  "encerradas",
] as const;
export type Faixa = (typeof FAIXAS)[number];

export const ROTULO_DA_FAIXA: Record<Faixa, string> = {
  atrasadas: "Atrasadas",
  hoje: "Hoje",
  amanha: "Amanhã",
  semana: "Próximos 7 dias",
  depois: "Mais para frente",
  sem_prazo: "Sem prazo",
  encerradas: "Encerradas",
};

/** Em que faixa a tarefa cai. Vale o DIA do prazo: a de hoje às 9h ainda é "Hoje" às 15h. */
export function faixaDaTarefa(
  t: Pick<Tarefa, "due_date" | "status">,
  hoje: string,
  fuso: string,
): Faixa {
  if (estaEncerrada(t)) return "encerradas";
  if (!t.due_date) return "sem_prazo";
  const dia = chaveDoDia(new Date(t.due_date), fuso);
  if (dia < hoje) return "atrasadas";
  if (dia === hoje) return "hoje";
  if (dia === somarDias(hoje, 1)) return "amanha";
  return dia <= somarDias(hoje, 7) ? "semana" : "depois";
}

export type Situacao = "abertas" | "encerradas" | "todas";
export type Agrupamento = "prazo" | "cliente" | "responsavel" | "prioridade";

export interface FiltroDasTarefas {
  busca: string;
  /** Ids de cliente; vazio = todos. */
  clientes: readonly string[];
  /** Id da pessoa, `"todas"` ou `"ninguem"`. */
  responsavel: string;
  situacao: Situacao;
}

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function filtrar(
  tarefas: readonly Tarefa[],
  f: FiltroDasTarefas,
  nomeDoCliente: (id: string) => string,
): Tarefa[] {
  const termo = semAcento(f.busca.trim());
  const clientes = new Set(f.clientes);
  return tarefas.filter((t) => {
    if (clientes.size > 0 && !clientes.has(t.organization_id)) return false;
    if (f.situacao !== "todas" && estaEncerrada(t) !== (f.situacao === "encerradas")) return false;
    if (f.responsavel === "ninguem" && t.assigned_to) return false;
    if (
      f.responsavel !== "todas" &&
      f.responsavel !== "ninguem" &&
      t.assigned_to !== f.responsavel
    ) {
      return false;
    }
    return (
      !termo ||
      semAcento(`${t.title} ${t.cliente_nome ?? ""} ${nomeDoCliente(t.organization_id)}`).includes(
        termo,
      )
    );
  });
}

const PESO: Record<PrioridadeDaTarefa, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

/** Prazo mais próximo primeiro (sem prazo no fim), depois a prioridade. As encerradas vão para o fim, a última antes. */
export function ordenar(tarefas: readonly Tarefa[]): Tarefa[] {
  const instante = (iso: string | null) => (iso ? new Date(iso).getTime() : Infinity);
  return [...tarefas].sort((a, b) => {
    const fa = estaEncerrada(a);
    const fb = estaEncerrada(b);
    if (fa !== fb) return fa ? 1 : -1;
    if (fa) return b.updated_at.localeCompare(a.updated_at);
    const pa = instante(a.due_date);
    const pb = instante(b.due_date);
    if (pa !== pb) return pa < pb ? -1 : 1;
    return PESO[a.priority] - PESO[b.priority] || a.title.localeCompare(b.title, "pt-BR");
  });
}

export interface GrupoDeTarefas {
  id: string;
  titulo: string;
  /** Hex do cliente, quando o grupo é um cliente. */
  cor?: string;
  tarefas: Tarefa[];
}

const ROTULO_DA_PRIORIDADE: Record<PrioridadeDaTarefa, string> = {
  urgent: "Urgente",
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

/** Divide a lista em grupos, na ordem de leitura; grupo vazio não aparece. */
export function agrupar(
  tarefas: readonly Tarefa[],
  por: Agrupamento,
  ctx: {
    hoje: string;
    fuso: string;
    clientes: readonly ClienteDasTarefas[];
    pessoas: readonly { id: string; nome: string }[];
  },
): GrupoDeTarefas[] {
  const chaveDe = (t: Tarefa): string =>
    por === "prazo"
      ? faixaDaTarefa(t, ctx.hoje, ctx.fuso)
      : por === "cliente"
        ? t.organization_id
        : por === "prioridade"
          ? t.priority
          : (t.assigned_to ?? "ninguem");
  const porChave = new Map<string, Tarefa[]>();
  for (const t of ordenar(tarefas)) {
    const chave = chaveDe(t);
    const lista = porChave.get(chave);
    if (lista) lista.push(t);
    else porChave.set(chave, [t]);
  }
  const moldes: Array<Omit<GrupoDeTarefas, "tarefas">> =
    por === "prazo"
      ? FAIXAS.map((id) => ({ id, titulo: ROTULO_DA_FAIXA[id] }))
      : por === "cliente"
        ? ctx.clientes.map((c) => ({ id: c.id, titulo: c.name, cor: c.cor }))
        : por === "prioridade"
          ? (["urgent", "high", "medium", "low"] as const).map((id) => ({
              id,
              titulo: ROTULO_DA_PRIORIDADE[id],
            }))
          : [
              ...ctx.pessoas.map((p) => ({ id: p.id, titulo: p.nome })),
              // Quem saiu da equipe continua dono das tarefas que tinha: elas não podem sumir da lista.
              ...[...porChave.keys()]
                .filter((id) => id !== "ninguem" && !ctx.pessoas.some((p) => p.id === id))
                .map((id) => ({ id, titulo: "Ex-membro" })),
              { id: "ninguem", titulo: "Sem responsável" },
            ];
  return moldes.flatMap((m) => {
    const lista = porChave.get(m.id);
    return lista ? [{ ...m, tarefas: lista }] : [];
  });
}

export interface ContagemDeTarefas {
  atrasadas: number;
  hoje: number;
  /** De amanhã até daqui a 7 dias. */
  semana: number;
  abertas: number;
}

export function contar(tarefas: readonly Tarefa[], hoje: string, fuso: string): ContagemDeTarefas {
  const c: ContagemDeTarefas = { atrasadas: 0, hoje: 0, semana: 0, abertas: 0 };
  for (const t of tarefas) {
    const faixa = faixaDaTarefa(t, hoje, fuso);
    if (faixa === "encerradas") continue;
    c.abertas++;
    if (faixa === "atrasadas") c.atrasadas++;
    else if (faixa === "hoje") c.hoje++;
    else if (faixa === "amanha" || faixa === "semana") c.semana++;
  }
  return c;
}
