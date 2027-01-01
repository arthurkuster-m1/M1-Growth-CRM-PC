/**
 * O PLANO DO GUIA → O CRONOGRAMA. Funções PURAS: a mesma lista que a tela do Guia mostra (o foco da semana,
 * as tarefas menores e o que vem depois, com o que a pessoa editou no plano) vira grupos com semanas; depois
 * deles, o que ainda falta das fases. O que se repete e o que é "quando houver demanda" não é barra.
 */
import type {
  GrupoDoPlano,
  LinhaDoPlano,
  MetaDoGuia,
  PlanoParaOCronograma,
  ValorDoGuia,
} from "@/lib/marketing/cronograma-do-guia";

import { alvoDoMes } from "./calculadora-do-caminho";
import {
  SO_DEPOIS,
  calcularCaminho,
  tarefaDoCaminhoParaCriar,
  type Caminho,
  type MedidoNoCrm,
} from "./caminho";
import {
  MESMA_COISA,
  contextoDoGuia,
  faseEmCurso,
  fazerAgora,
  listaUnica,
  type ItemDoGuia,
} from "./lista-unica";
import { alvosCombinados, metaDoMes } from "./meta";
import { respondida, type RespostasDaFase0 } from "./onboarding";
import { planoDasRespostas } from "./plano-editado";
import { ehDoPreparo } from "./preparo";
import { organizarSemana } from "./semana";
import { NOME_DA_FASE, type FaseDaTrilha, type MotorId } from "./trilha";
import { comTarefasLigadas, tarefaDaAcao, type ContextoDaTrilha } from "./trilha-calculos";
import { tarefaParaCriar, type TarefaParaCriar } from "./trilha-tarefas";

export interface EntradaDoPlano {
  respostas: RespostasDaFase0;
  feitas: readonly string[];
  passosFeitos: ReadonlySet<string>;
  tarefas: Parameters<typeof comTarefasLigadas>[1] &
    Readonly<Record<string, { taskId: string | null; status: string | null }>>;
  motores: readonly MotorId[];
  medido: MedidoNoCrm;
  ordem?: Readonly<Record<string, number>>;
}

export interface GuiaLido {
  caminho: Caminho | null;
  ctx: ContextoDaTrilha;
  itens: ItemDoGuia[];
  plano: PlanoParaOCronograma;
}

const GEMEA = new Map<string, string>(
  Object.entries(MESMA_COISA).flatMap(([ca, acao]) => [
    [ca, acao],
    [acao, ca],
  ]),
);
const semanaDoDia = (dia: number) => Math.floor((dia - 1) / 7) + 1;
const ehBarra = (i: ItemDoGuia) => !!i.caminho || (!!i.acao && "dias" in i.acao.prazo);

export function lerPlanoDoGuia(e: EntradaDoPlano): GuiaLido {
  const caminho = Object.values(e.respostas).some(respondida)
    ? calcularCaminho(e.respostas, e.medido)
    : null;
  const editado = planoDasRespostas(e.respostas);
  const pedido = {
    caminho,
    ctx: comTarefasLigadas(contextoDoGuia(e.respostas, e.motores, caminho), e.tarefas),
    feitas: new Set(e.feitas),
    passosFeitos: e.passosFeitos,
    tarefas: e.tarefas,
    ordem: e.ordem,
    tiradas: editado.tiradas,
  };
  const itens = listaUnica(pedido);
  const agora = fazerAgora(itens, pedido).filter((i) => !i.fora);
  const semana = organizarSemana(agora, caminho, faseEmCurso(itens), editado);

  const linha = (i: ItemDoGuia, semanaInicio: number, semanaFim = semanaInicio): LinhaDoPlano => ({
    acaoId: i.id,
    gemea: GEMEA.get(i.id) ?? null,
    titulo: i.titulo.slice(0, 200),
    semanaInicio,
    semanaFim,
    concluida: i.estado === "concluida",
  });
  const grupos: GrupoDoPlano[] = [];

  // Uma etapa por semana; o preparo inteiro (os primeiros 7 dias) conta como uma, igual ao Guia.
  let vez = 0;
  let noPreparo = false;
  const etapas = [semana.foco, ...semana.depois].flatMap((p) => (p ? [p] : []));
  for (const p of etapas) {
    const preparo = ehDoPreparo(p.id);
    if (!preparo || !noPreparo) vez += 1;
    noPreparo = preparo;
    const daVez = vez;
    grupos.push({
      id: p.id,
      nome: p.titulo.slice(0, 80) || "Etapa do plano",
      doPlano: true,
      linhas: p.itens.filter(ehBarra).map((i) => linha(i, daVez + (SO_DEPOIS.has(i.id) ? 1 : 0))),
    });
  }
  const curtas = semana.curtas.filter(ehBarra).map((i) => linha(i, i.caminho?.etapa ?? 1));
  grupos.splice(1, 0, { id: "curtas", nome: "Tarefas menores", doPlano: true, linhas: curtas });
  for (const p of semana.prontos)
    grupos.push({
      id: p.id,
      nome: p.titulo.slice(0, 80) || "Etapa do plano",
      doPlano: true,
      linhas: p.itens.filter(ehBarra).map((i) => linha(i, 1)),
    });

  // O resto de cada fase entra depois do plano, na janela de dias que o catálogo dá.
  const jaFoi = new Set(grupos.flatMap((g) => g.linhas.map((l) => l.acaoId)));
  let antes = Math.max(vez, ...grupos.flatMap((g) => g.linhas.map((l) => l.semanaFim)));
  for (const fase of [1, 2, 3] as FaseDaTrilha[]) {
    const daFase = itens.filter(
      (i) => i.fase === fase && !jaFoi.has(i.id) && !i.fora && i.recolhida === null && ehBarra(i),
    );
    const abertas = daFase.filter((i) => i.estado !== "concluida");
    const janela = (i: ItemDoGuia): readonly [number, number] =>
      i.acao && "dias" in i.acao.prazo
        ? [semanaDoDia(i.acao.prazo.dias[0]), semanaDoDia(i.acao.prazo.dias[1])]
        : [1, 1];
    const primeira = abertas.length > 0 ? Math.min(...abertas.map((i) => janela(i)[0])) : 1;
    const naSemana = (n: number) => Math.max(1, antes + n - primeira + 1);
    const linhas = daFase.map((i) => linha(i, naSemana(janela(i)[0]), naSemana(janela(i)[1])));
    if (linhas.length > 0)
      grupos.push({ id: `fase-${fase}`, nome: NOME_DA_FASE[fase], doPlano: false, linhas });
    antes = Math.max(antes, ...abertas.map((i) => naSemana(janela(i)[1])));
  }

  return {
    caminho,
    ctx: pedido.ctx,
    itens,
    plano: {
      grupos: grupos.filter((g) => g.linhas.length > 0),
      // A linha que trocou de nome (ação ↔ tarefa do Caminho) continua no Guia.
      noGuia: itens
        .filter((i) => i.recolhida === null)
        .flatMap((i) => [i.id, GEMEA.get(i.id) ?? i.id]),
    },
  };
}

/** O item do Guia com este id, ou o que hoje ocupa o lugar dele. */
export const acharNoGuia = (
  lido: Pick<GuiaLido, "itens">,
  acaoId: string,
): ItemDoGuia | undefined =>
  lido.itens.find((x) => x.id === acaoId) ?? lido.itens.find((x) => x.id === GEMEA.get(acaoId));

/** O que gravar em Tarefas para uma linha do Guia (sem o prazo: quem chama sabe a semana). */
export function tarefaDoGuia(
  lido: GuiaLido,
  acaoId: string,
  inicio: string,
  feitas: ReadonlySet<string>,
  passosFeitos: ReadonlySet<string>,
): TarefaParaCriar | null {
  const i = acharNoGuia(lido, acaoId);
  if (!i) return null;
  if (i.caminho) return tarefaDoCaminhoParaCriar(i.caminho, inicio);
  return tarefaParaCriar(tarefaDaAcao(i.acao!, lido.ctx, inicio, feitas, passosFeitos), i.fase);
}

const MOLDE: Record<MetaDoGuia, Pick<ValorDoGuia, "titulo" | "tipo" | "unidade" | "descricao">> = {
  faturamento: {
    titulo: "Faturamento por mês",
    tipo: "moeda",
    unidade: "",
    descricao: "Quanto a empresa quer receber em cada mês.",
  },
  vendas: {
    titulo: "Clientes novos por mês",
    tipo: "numero",
    unidade: "clientes",
    descricao: "Quantas vendas por mês levam ao faturamento da meta.",
  },
  leads: {
    titulo: "Contatos por mês",
    tipo: "numero",
    unidade: "contatos",
    descricao: "Quantas pessoas precisam chegar por mês para fechar essas vendas.",
  },
  investido: {
    titulo: "Investimento em anúncios por mês",
    tipo: "moeda",
    unidade: "",
    descricao: "A verba por mês se todos os contatos viessem de anúncio.",
  },
  cpl: {
    titulo: "Custo por contato",
    tipo: "moeda",
    unidade: "",
    descricao: "Quanto pode custar cada contato, no máximo. Aqui, menor é melhor.",
  },
};

/** As metas que as respostas do Guia já dizem, em reais (o Guia guarda centavos). */
export function metasDoGuia(r: RespostasDaFase0): ValorDoGuia[] {
  if (!Object.values(r).some(respondida)) return [];
  const alvo = alvoDoMes(r);
  const reais = (cents: number | null) => (cents === null ? null : Math.round(cents) / 100);
  const k7 = respondida(r.K7) && typeof r.K7?.valor === "number" ? r.K7.valor : null;
  const valores: Record<MetaDoGuia, number | null> = {
    faturamento: reais(metaDoMes(r).valor),
    vendas: alvo.vendasNecessarias === null ? null : Math.ceil(alvo.vendasNecessarias - 1e-9),
    leads: alvo.leadsNecessarios === null ? null : Math.ceil(alvo.leadsNecessarios - 1e-9),
    investido: reais(alvo.investimentoNecessarioCents),
    cpl: reais(alvosCombinados(r).custo ?? k7),
  };
  return (Object.keys(valores) as MetaDoGuia[])
    .filter((k) => (valores[k] ?? 0) > 0)
    .map((k) => ({
      ...MOLDE[k],
      guia_meta: k,
      fonte: k,
      valor_alvo: valores[k],
      valor_atual: null,
      periodo: "mes",
      periodo_de: null,
      periodo_ate: null,
      calculo: "soma",
    }));
}
