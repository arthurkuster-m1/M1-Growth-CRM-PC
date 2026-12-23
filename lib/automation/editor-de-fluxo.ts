/**
 * O que o editor em diagrama faz com o grafo ANTES de mostrar e ANTES de salvar. Puro, sem tela nem banco.
 *
 * ═══ O "FIM" NÃO APARECE ═══
 *
 * O motor exige que todo caminho termine num nó `end`. Para quem monta, isso é burocracia: um caminho sem próximo
 * passo já terminou. Então o editor esconde o fim comum e, ao salvar, liga a ele toda saída solta. O fim com
 * significado próprio (follow-up que marca "Convertido") continua visível.
 */
import {
  flowNodeSchema,
  nodeBranches,
  type FlowBranch,
  type FlowEdge,
  type FlowGraph,
  type FlowNode,
} from "@/lib/followup/graph-schema";

export const ID_DO_FIM = "fim";
export const NOTA_DO_FIM = "Automação concluída";

function ehFimComum(n: FlowNode): boolean {
  return (
    n.type === "end" &&
    n.config.outcome === "custom" &&
    n.config.ao_finalizar === undefined &&
    (n.config.note === undefined || n.config.note === NOTA_DO_FIM)
  );
}

/** O grafo que a tela mostra: sem o fim comum e sem as setas que iam para ele. */
export function semFimComum(graph: FlowGraph): FlowGraph {
  const escondidos = new Set(graph.nodes.filter(ehFimComum).map((n) => n.id));
  if (escondidos.size === 0) return graph;
  return {
    ...graph,
    nodes: graph.nodes.filter((n) => !escondidos.has(n.id)),
    edges: graph.edges.filter((e) => !escondidos.has(e.target)),
  };
}

/**
 * As saídas que a tela desenha. No "Se… senão" simples o motor tem três (Sim, Não e uma de escape que nunca é
 * tomada); desenhar a terceira só confunde — ela vai sozinha para o fim.
 */
export function saidasVisiveis(node: FlowNode): FlowBranch[] {
  if (node.type === "end") return [];
  const ramos = nodeBranches(node);
  if (node.type === "condition" && node.config.branching !== "per_check") {
    return ramos.filter((r) => r.kind !== "fallback");
  }
  return ramos;
}

const mesmaCondicao = (a: FlowEdge["condition"], b: FlowEdge["condition"]) =>
  JSON.stringify(a) === JSON.stringify(b);

/** O grafo que o motor recebe: toda saída sem próximo passo termina no fim. */
export function comFim(graph: FlowGraph): FlowGraph {
  const base = semFimComum(graph);
  const soltas: Array<{ origem: string; condition: FlowEdge["condition"] }> = [];
  for (const n of base.nodes) {
    if (n.type === "end") continue;
    for (const ramo of nodeBranches(n)) {
      const ligada = base.edges.some(
        (e) => e.source === n.id && mesmaCondicao(e.condition, ramo.condition),
      );
      if (!ligada) soltas.push({ origem: n.id, condition: ramo.condition });
    }
  }
  if (soltas.length === 0) return base;

  const usados = new Set(base.nodes.map((n) => n.id));
  let id = ID_DO_FIM;
  for (let i = 2; usados.has(id); i++) id = `${ID_DO_FIM}-${i}`;
  const direita = Math.max(0, ...base.nodes.map((n) => n.position.x));
  return {
    ...base,
    nodes: [
      ...base.nodes,
      {
        id,
        type: "end",
        label: "Fim",
        position: { x: direita + PASSO_X, y: 0 },
        config: { outcome: "custom", note: NOTA_DO_FIM },
      },
    ],
    edges: [
      ...base.edges,
      ...soltas.map((s, i) => ({
        id: `ate-o-fim-${i + 1}`,
        source: s.origem,
        target: id,
        priority: 0,
        condition: s.condition,
      })),
    ],
  };
}

// ─── posição ─────────────────────────────────────────────────────────────────

export const PASSO_X = 250;
export const PASSO_Y = 190;

type NoComPosicao = { id: string; position: { x: number; y: number } };
type Seta = { source: string; target: string };

/**
 * Da esquerda para a direita: cada passo uma coluna depois do anterior; quem abre caminhos fica no meio deles.
 * `abreCaminhos` dá mais espaço à direita de quem tem várias saídas, para os nomes delas caberem.
 */
export function organizar<N extends NoComPosicao>(
  nos: readonly N[],
  setas: readonly Seta[],
  abreCaminhos: (id: string) => boolean = () => false,
): Map<string, { x: number; y: number }> {
  const filhos = new Map<string, string[]>(nos.map((n) => [n.id, []]));
  const comPai = new Set<string>();
  for (const s of setas) {
    if (!filhos.has(s.source) || !filhos.has(s.target) || s.source === s.target) continue;
    filhos.get(s.source)!.push(s.target);
    comPai.add(s.target);
  }

  // Coluna = o caminho mais longo desde a raiz. A volta de um laço (que já está no caminho) não conta.
  const coluna = new Map<string, number>();
  const desce = (id: string, c: number, caminho: Set<string>) => {
    if (caminho.has(id)) return;
    if ((coluna.get(id) ?? -1) >= c) return;
    coluna.set(id, c);
    caminho.add(id);
    const passo = abreCaminhos(id) ? 1.4 : 1;
    for (const f of filhos.get(id)!) desce(f, c + passo, caminho);
    caminho.delete(id);
  };
  const raizes = nos.filter((n) => !comPai.has(n.id)).map((n) => n.id);
  for (const r of raizes) desce(r, 0, new Set());
  for (const n of nos) if (!coluna.has(n.id)) desce(n.id, 0, new Set());

  const linha = new Map<string, number>();
  let proxima = 0;
  const poe = (id: string): number => {
    const ja = linha.get(id);
    if (ja !== undefined) return ja;
    linha.set(id, proxima); // marca antes de descer: laço não entra em recursão infinita
    const novos = filhos.get(id)!.filter((f) => !linha.has(f));
    if (novos.length === 0) {
      const y = proxima;
      proxima += 1;
      linha.set(id, y);
      return y;
    }
    const ys = novos.map(poe);
    const y = (ys[0]! + ys[ys.length - 1]!) / 2;
    linha.set(id, y);
    return y;
  };
  for (const r of raizes) poe(r);
  for (const n of nos) poe(n.id);

  const topo = Math.min(...linha.values(), Infinity);
  return new Map(
    nos.map((n) => [
      n.id,
      {
        x: coluna.get(n.id)! * PASSO_X,
        y: (linha.get(n.id)! - (Number.isFinite(topo) ? topo : 0)) * PASSO_Y,
      },
    ]),
  );
}

/** O desenho gravado é de cima para baixo (editor antigo, regra convertida)? Então a tela o deita. */
export function precisaOrganizar(graph: FlowGraph): boolean {
  if (graph.nodes.length < 2) return false;
  const pos = new Map(graph.nodes.map((n) => [n.id, n.position]));
  const paraTras = graph.edges.filter((e) => {
    const a = pos.get(e.source);
    const b = pos.get(e.target);
    return a && b && b.x - a.x < 120;
  });
  return paraTras.length > graph.edges.length / 2;
}

/** Os passos que ainda não passam no schema (sem canal, sem etapa...), com o primeiro motivo. */
export function passosIncompletos(
  nos: ReadonlyArray<{ id: string; type: string; label: string; config: unknown }>,
): Map<string, string> {
  const faltas = new Map<string, string>();
  for (const n of nos) {
    const lido = flowNodeSchema.safeParse({
      id: n.id,
      type: n.type,
      label: n.label || "Passo",
      position: { x: 0, y: 0 },
      config: n.config,
    });
    const semValor =
      n.type === "condition" &&
      ((n.config as { checks?: Array<{ value?: unknown }> }).checks ?? []).some(
        (c) => c.value === "" || c.value === undefined,
      );
    if (!lido.success || semValor) faltas.set(n.id, "Falta preencher este passo.");
  }
  return faltas;
}

// ─── edição ──────────────────────────────────────────────────────────────────

export interface NoDoEditor {
  id: string;
  type: FlowNode["type"];
  label: string;
  position: { x: number; y: number };
  /** Pode estar incompleta (passo recém-criado); `passosIncompletos` diz quais. */
  config: Record<string, unknown>;
}

export interface Desenho {
  nos: NoDoEditor[];
  setas: FlowEdge[];
}

/** Um ponto do desenho onde cabe um passo: a saída de um passo, ligada ou não. */
export interface Saida {
  origem: string;
  condition: FlowEdge["condition"];
}

export const mesmaSaida = (s: Saida, e: Pick<FlowEdge, "source" | "condition">) =>
  s.origem === e.source && mesmaCondicao(s.condition, e.condition);

export function novoId(prefixo: string, usados: ReadonlyArray<{ id: string }>): string {
  const ids = new Set(usados.map((x) => x.id));
  for (let i = 1; ; i++) if (!ids.has(`${prefixo}-${i}`)) return `${prefixo}-${i}`;
}

/** As setas na ordem em que as saídas aparecem no cartão: o caminho de cima do cartão fica em cima no desenho. */
function emOrdem({ nos, setas }: Desenho): FlowEdge[] {
  const ordem = new Map<string, number>();
  for (const n of nos) {
    saidasVisiveis(n as FlowNode).forEach((r, i) => {
      for (const e of setas) {
        if (e.source === n.id && mesmaCondicao(e.condition, r.condition)) ordem.set(e.id, i);
      }
    });
  }
  return [...setas].sort((a, b) => (ordem.get(a.id) ?? 99) - (ordem.get(b.id) ?? 99));
}

function posicoes(d: Desenho) {
  const varias = new Set(
    d.nos.filter((n) => saidasVisiveis(n as FlowNode).length > 1).map((n) => n.id),
  );
  return organizar(d.nos, emOrdem(d), (id) => varias.has(id));
}

export function arrumar(d: Desenho): Desenho {
  const pos = posicoes(d);
  return { ...d, nos: d.nos.map((n) => ({ ...n, position: pos.get(n.id)! })) };
}

function estaArrumado(d: Desenho): boolean {
  const pos = posicoes(d);
  return d.nos.every((n) => {
    const p = pos.get(n.id)!;
    return Math.abs(p.x - n.position.x) < 2 && Math.abs(p.y - n.position.y) < 2;
  });
}

/**
 * Põe um passo na saída. Se ela já levava a outro passo, o novo entra NO MEIO e segue para ele pela primeira
 * saída. Quem arrumou o desenho à mão não o perde: só o que está à direita anda para abrir espaço.
 */
export function inserirPasso(
  d: Desenho,
  saida: Saida,
  passo: Omit<NoDoEditor, "position">,
): Desenho {
  const arrumado = estaArrumado(d);
  const antiga = d.setas.find((e) => mesmaSaida(saida, e));
  const origem = d.nos.find((n) => n.id === saida.origem);
  const x = (origem?.position.x ?? 0) + PASSO_X;
  const y = origem?.position.y ?? 0;
  const novo: NoDoEditor = { ...passo, position: { x, y } };
  const setas = d.setas.filter((e) => e !== antiga);
  setas.push({
    id: novoId("seta", d.setas),
    source: saida.origem,
    target: novo.id,
    priority: 0,
    condition: saida.condition,
  });
  const primeira = saidasVisiveis(novo as FlowNode)[0];
  if (antiga && primeira) {
    setas.push({
      id: novoId("seta", [...d.setas, ...setas]),
      source: novo.id,
      target: antiga.target,
      priority: 0,
      condition: primeira.condition,
    });
  }
  if (arrumado) return arrumar({ nos: [...d.nos, novo], setas });
  const ocupado = d.nos.some(
    (n) => Math.abs(n.position.x - x) < PASSO_X - 40 && Math.abs(n.position.y - y) < PASSO_Y - 40,
  );
  const nos = ocupado
    ? d.nos.map((n) =>
        n.id !== saida.origem && n.position.x >= x - 40
          ? { ...n, position: { ...n.position, x: n.position.x + PASSO_X } }
          : n,
      )
    : d.nos;
  return { nos: [...nos, novo], setas };
}

/** Tira um passo e emenda: quem levava a ele passa a levar ao que vinha depois (pela primeira saída). */
export function removerPasso(d: Desenho, id: string): Desenho {
  const no = d.nos.find((n) => n.id === id);
  if (!no || no.type === "trigger") return d;
  const arrumado = estaArrumado(d);
  const primeira = saidasVisiveis(no as FlowNode)[0];
  const seguinte = primeira
    ? d.setas.find((e) => mesmaSaida({ origem: id, condition: primeira.condition }, e))?.target
    : undefined;
  const setas = d.setas.flatMap((e) => {
    if (e.source === id) return [];
    if (e.target !== id) return [e];
    return seguinte && seguinte !== e.source && seguinte !== id ? [{ ...e, target: seguinte }] : [];
  });
  const r = { nos: d.nos.filter((n) => n.id !== id), setas };
  return arrumado ? arrumar(r) : r;
}

/** Uma saída leva a um passo só: ligar de novo troca o destino. */
export function ligar(d: Desenho, saida: Saida, destino: string): Desenho {
  const alvo = d.nos.find((n) => n.id === destino);
  if (!alvo || alvo.type === "trigger" || destino === saida.origem) return d;
  return {
    ...d,
    setas: [
      ...d.setas.filter((e) => !mesmaSaida(saida, e)),
      {
        id: novoId("seta", d.setas),
        source: saida.origem,
        target: destino,
        priority: 0,
        condition: saida.condition,
      },
    ],
  };
}

/** Mudou a configuração: seta de uma saída que não existe mais sai junto (senão ficaria presa no nada). */
export function comConfig(d: Desenho, id: string, config: Record<string, unknown>): Desenho {
  const nos = d.nos.map((n) => (n.id === id ? { ...n, config } : n));
  const no = nos.find((n) => n.id === id);
  if (!no || no.type === "end") return { ...d, nos };
  const vivas = nodeBranches(no as FlowNode);
  return {
    nos,
    setas: d.setas.filter(
      (e) => e.source !== id || vivas.some((r) => mesmaCondicao(r.condition, e.condition)),
    ),
  };
}

export function abrirDesenho(graph: FlowGraph | null): {
  desenho: Desenho;
  settings: FlowGraph["settings"];
} {
  if (!graph) {
    return {
      desenho: {
        nos: [
          {
            id: "gatilho",
            type: "trigger",
            label: "Gatilho",
            position: { x: 0, y: 0 },
            config: {},
          },
        ],
        setas: [],
      },
      settings: undefined,
    };
  }
  const g = semFimComum(graph);
  const desenho: Desenho = {
    nos: g.nodes.map((n) => ({ ...n, config: n.config as Record<string, unknown> })),
    setas: g.edges,
  };
  return { desenho: precisaOrganizar(g) ? arrumar(desenho) : desenho, settings: graph.settings };
}

export function fecharDesenho(d: Desenho, settings: FlowGraph["settings"]): FlowGraph {
  return comFim({
    nodes: d.nos as unknown as FlowNode[],
    edges: d.setas,
    ...(settings ? { settings } : {}),
  });
}
