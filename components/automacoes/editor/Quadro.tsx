"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import {
  Background,
  BackgroundVariant,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  getBezierPath,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import {
  ligar,
  mesmaSaida,
  saidasVisiveis,
  type Desenho,
  type NoDoEditor,
  type Saida,
} from "@/lib/automation/editor-de-fluxo";
import type { ResultadoDoPasso } from "@/lib/automation/leitura-das-automacoes";
import type { FlowNode } from "@/lib/followup/graph-schema";
import { Check, Clock, Copy, Plus, Trash, Warning, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { COR, Icone } from "../icones";

export interface AparenciaDoNo {
  icone: string;
  cor: keyof typeof COR;
  titulo: string;
  resumo: string | null;
  /** O que falta preencher, ou o motivo de não ligar. */
  problema: string | null;
  /** Texto de cada saída, na ordem de `saidasVisiveis`. */
  saidas: string[];
  /** Como o passo se saiu na última vez que rodou, no selo do canto. */
  resultado?: { tom: ResultadoDoPasso; texto?: string } | null;
  /** Numa execução, o passo por onde o lead não passou. */
  apagado?: boolean;
}

const TOM: Record<
  ResultadoDoPasso,
  { cor: string; borda: string; icone: typeof Check; nome: string }
> = {
  ok: { cor: "bg-success", borda: "border-success", icone: Check, nome: "Feito" },
  pulou: { cor: "bg-warning", borda: "border-warning", icone: Warning, nome: "Pulou" },
  falhou: { cor: "bg-destructive", borda: "border-destructive", icone: X, nome: "Falhou" },
  esperando: { cor: "bg-info-fg", borda: "border-info-fg", icone: Clock, nome: "Esperando" },
};

interface Acoes {
  abrir: (id: string) => void;
  duplicar: (id: string) => void;
  excluir: (id: string) => void;
  adicionar: (saida: Saida) => void;
  soltar: (setaId: string) => void;
}

const AcoesDoQuadro = createContext<(Acoes & { somenteLeitura: boolean }) | null>(null);
const useAcoes = () => useContext(AcoesDoQuadro)!;

const LADO = 96;
const POR_SAIDA = 44;
const PONTO = 12;

const alturaDo = (saidas: number) => Math.max(LADO, saidas * POR_SAIDA + 8);
const alturaDaSaida = (i: number, total: number) =>
  alturaDo(total) / 2 + (i - (total - 1) / 2) * POR_SAIDA;
/** O cartão alto cresce para os dois lados: o meio dele fica na linha dos outros. */
const subida = (no: NoDoEditor) => (alturaDo(saidasVisiveis(no as FlowNode).length) - LADO) / 2;

type DadosDoNo = {
  no: NoDoEditor;
  aparencia: AparenciaDoNo;
  /** Uma por saída: `true` = já leva a um passo. */
  ligadas: boolean[];
  sozinho: boolean;
};
type NoRF = Node<DadosDoNo, "passo">;
type SetaRF = Edge<{ saida: Saida; deVarias: boolean; percorrida: boolean }, "seta">;

function CartaoDoPasso({ data, selected }: NodeProps<NoRF>) {
  const { no, aparencia: a, ligadas, sozinho } = data;
  const acoes = useAcoes();
  const gatilho = no.type === "trigger";
  const saidas = saidasVisiveis(no as FlowNode);
  const altura = alturaDo(saidas.length);
  const tom = a.resultado ? TOM[a.resultado.tom] : null;

  return (
    <div
      // Sem arrastar nem selecionar, o React Flow desliga o clique do nó: aqui ele abre os dados.
      className={cn("group pointer-events-auto relative", a.apagado && "opacity-45")}
      style={{ width: LADO, height: altura }}
    >
      {!gatilho && !acoes.somenteLeitura && (
        <div
          className={cn(
            "absolute -top-11 left-1/2 z-10 flex -translate-x-1/2 gap-1 rounded-full border border-border bg-card p-1 opacity-0 shadow-sm transition-opacity",
            "pointer-events-none group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100",
            selected && "pointer-events-auto opacity-100",
          )}
        >
          <BotaoDoCartao rotulo="Duplicar passo" onClick={() => acoes.duplicar(no.id)}>
            <Copy size={16} aria-hidden />
          </BotaoDoCartao>
          <BotaoDoCartao rotulo="Excluir passo" onClick={() => acoes.excluir(no.id)}>
            <Trash size={16} aria-hidden />
          </BotaoDoCartao>
        </div>
      )}

      <button
        type="button"
        onClick={() => acoes.abrir(no.id)}
        data-testid={`no-${no.id}`}
        aria-label={`${acoes.somenteLeitura ? "Ver dados" : "Configurar"}: ${a.titulo}`}
        className={cn(
          "grid h-full w-full place-items-center border-2 bg-card shadow-sm transition-[box-shadow,border-color] hover:shadow-md",
          gatilho ? "rounded-l-[48px] rounded-r-2xl" : "rounded-2xl",
          a.problema
            ? "border-warning"
            : selected
              ? "border-primary"
              : tom
                ? tom.borda
                : "border-border hover:border-primary",
          acoes.somenteLeitura && selected && "ring-4 ring-primary/25",
        )}
      >
        <span className={cn("grid h-14 w-14 place-items-center rounded-2xl", COR[a.cor])}>
          <Icone nome={a.icone} size={32} />
        </span>
      </button>

      {a.problema && (
        <span
          title={a.problema}
          className="pointer-events-none absolute right-1.5 bottom-1.5 grid h-6 w-6 place-items-center rounded-full bg-warning text-white"
        >
          <Warning size={14} aria-hidden />
        </span>
      )}

      {tom && !a.problema && (
        <span
          data-testid={`resultado-${no.id}`}
          title={tom.nome}
          className={cn(
            "pointer-events-none absolute -top-2.5 -right-2.5 flex h-6 min-w-6 items-center justify-center gap-1 rounded-full px-1 text-xs font-bold text-white",
            tom.cor,
          )}
        >
          <tom.icone size={14} weight="bold" aria-hidden />
          {a.resultado?.texto && <span className="pr-1">{a.resultado.texto}</span>}
        </span>
      )}

      <div className="pointer-events-none absolute top-full left-1/2 mt-2 w-[196px] -translate-x-1/2 text-center">
        <p className="line-clamp-2 text-sm leading-tight font-semibold text-foreground">
          {a.titulo}
        </p>
        <p
          className={cn(
            "mt-0.5 line-clamp-2 text-[13px] leading-snug",
            a.problema ? "text-warning-fg" : "text-muted-foreground",
          )}
        >
          {a.problema ?? a.resumo}
        </p>
      </div>

      {!gatilho && (
        <Handle
          id="entrada"
          type="target"
          position={Position.Left}
          className="!h-5 !w-2 !rounded-sm !border-0 !bg-border-strong"
          style={{ top: altura / 2 }}
        />
      )}
      {saidas.map((s, i) => {
        const y = alturaDaSaida(i, saidas.length);
        const rotulo = a.saidas[i];
        return (
          <div key={s.id}>
            <Handle
              id={s.id}
              type="source"
              position={Position.Right}
              className="!h-3 !w-3 !border-2 !border-card !bg-muted-foreground"
              style={{ top: y }}
            />
            {saidas.length > 1 && (
              <span
                className={cn(
                  "pointer-events-none absolute left-full max-w-[120px] truncate rounded-md bg-background px-1 text-[13px] font-medium text-muted-foreground",
                  // Solta, o nome fica ao lado do «+»; ligada, em cima da seta.
                  ligadas[i] ? "ml-3" : "ml-[58px]",
                )}
                style={{ top: ligadas[i] ? y - 21 : y - 10 }}
              >
                {rotulo}
              </span>
            )}
            {!ligadas[i] && !acoes.somenteLeitura && (
              <div
                className="absolute left-full flex -translate-y-1/2 items-center"
                style={{ top: y, paddingLeft: PONTO / 2 }}
              >
                <span
                  aria-hidden
                  className={cn("h-0.5 bg-border-strong", saidas.length > 1 ? "w-3.5" : "w-14")}
                />
                <button
                  type="button"
                  data-testid={`adicionar-${no.id}-${s.id}`}
                  aria-label={
                    saidas.length > 1 ? `Adicionar passo em ${rotulo}` : "Adicionar passo"
                  }
                  onClick={() => acoes.adicionar({ origem: no.id, condition: s.condition })}
                  className={cn(
                    "nodrag flex h-9 items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-border-strong bg-card text-sm font-medium transition-colors hover:border-primary hover:text-primary",
                    sozinho ? "px-3" : "w-9",
                  )}
                >
                  <Plus size={18} aria-hidden />
                  {sozinho && <span className="whitespace-nowrap">Adicionar passo</span>}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function BotaoDoCartao({
  rotulo,
  onClick,
  children,
}: {
  rotulo: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={rotulo}
      onClick={onClick}
      className="nodrag grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
    >
      {children}
    </button>
  );
}

function SetaComMais(p: EdgeProps<SetaRF>) {
  const acoes = useAcoes();
  const [caminho, meioX, meioY] = getBezierPath(p);
  // Saindo de quem abre caminhos, o «+» vai para perto do destino: no meio ele cobriria os nomes das saídas.
  const x = p.data?.deVarias ? p.targetX - 48 : meioX;
  const y = p.data?.deVarias ? p.targetY : meioY;
  return (
    <>
      <BaseEdge
        id={p.id}
        path={caminho}
        markerEnd={p.markerEnd}
        interactionWidth={28}
        style={{
          stroke: p.selected
            ? "var(--color-primary)"
            : p.data?.percorrida
              ? "var(--color-success)"
              : "var(--color-text-muted)",
          strokeWidth: p.data?.percorrida ? 3 : 2,
          opacity: acoes.somenteLeitura && !p.data?.percorrida ? 0.4 : 1,
        }}
      />
      {!acoes.somenteLeitura && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-auto absolute flex gap-1"
            style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
          >
            <button
              type="button"
              aria-label="Inserir passo aqui"
              title="Inserir passo aqui"
              onClick={() => p.data && acoes.adicionar(p.data.saida)}
              className="grid h-6 w-6 place-items-center rounded-md border border-border-strong bg-card text-muted-foreground shadow-sm transition-colors hover:border-primary hover:text-primary"
            >
              <Plus size={14} aria-hidden />
            </button>
            {p.selected && (
              <button
                type="button"
                aria-label="Desligar os dois passos"
                title="Desligar os dois passos"
                onClick={() => acoes.soltar(p.id)}
                className="grid h-6 w-6 place-items-center rounded-md border border-border-strong bg-card text-muted-foreground shadow-sm hover:border-destructive hover:text-destructive"
              >
                <X size={14} aria-hidden />
              </button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

// Fora do componente: o React Flow remonta tudo se estes objetos mudam a cada desenho.
const TIPOS_DE_NO = { passo: CartaoDoPasso };
const TIPOS_DE_SETA = { seta: SetaComMais };
const ENQUADRE = { padding: 0.25, maxZoom: 1, minZoom: 0.45 };

interface Props extends Acoes {
  desenho: Desenho;
  aparencias: ReadonlyMap<string, AparenciaDoNo>;
  selecionado: string | null;
  setaSelecionada: string | null;
  onSelecionarSeta: (id: string | null) => void;
  /** `lembrar: false` = arrastar, que não vira um passo do «Desfazer» a cada pixel. */
  onMudar: (d: Desenho, lembrar?: boolean) => void;
  /** As setas por onde a execução passou. */
  percorridas?: ReadonlySet<string>;
  somenteLeitura?: boolean;
}

function QuadroInterno({
  desenho,
  aparencias,
  selecionado,
  setaSelecionada,
  onSelecionarSeta,
  onMudar,
  percorridas,
  somenteLeitura = false,
  ...acoes
}: Props) {
  const { fitView } = useReactFlow();

  const nodes = useMemo<NoRF[]>(
    () =>
      desenho.nos.map((no) => {
        const saidas = saidasVisiveis(no as FlowNode);
        const height = alturaDo(saidas.length);
        const base = { width: PONTO, height: PONTO };
        return {
          id: no.id,
          type: "passo",
          position: { x: no.position.x, y: no.position.y - subida(no) },
          selected: no.id === selecionado,
          width: LADO,
          height,
          // Tamanho e pontos são conhecidos: o quadro não espera medir para desenhar as setas.
          measured: { width: LADO, height },
          handles: [
            ...(no.type === "trigger"
              ? []
              : [
                  {
                    id: "entrada",
                    type: "target" as const,
                    position: Position.Left,
                    x: -4,
                    y: height / 2 - PONTO / 2,
                    ...base,
                  },
                ]),
            ...saidas.map((s, i) => ({
              id: s.id,
              type: "source" as const,
              position: Position.Right,
              x: LADO - PONTO / 2,
              y: alturaDaSaida(i, saidas.length) - PONTO / 2,
              ...base,
            })),
          ],
          data: {
            no,
            aparencia: aparencias.get(no.id)!,
            ligadas: saidas.map((s) =>
              desenho.setas.some((e) => mesmaSaida({ origem: no.id, condition: s.condition }, e)),
            ),
            sozinho: desenho.nos.length === 1,
          },
        };
      }),
    [desenho, aparencias, selecionado],
  );

  const edges = useMemo<SetaRF[]>(
    () =>
      desenho.setas.flatMap((e) => {
        const origem = desenho.nos.find((n) => n.id === e.source);
        const ramo =
          origem &&
          saidasVisiveis(origem as FlowNode).find((s) =>
            mesmaSaida({ origem: e.source, condition: s.condition }, e),
          );
        if (!ramo) return [];
        return [
          {
            id: e.id,
            type: "seta" as const,
            source: e.source,
            target: e.target,
            sourceHandle: ramo.id,
            targetHandle: "entrada",
            selected: e.id === setaSelecionada,
            markerEnd: { type: MarkerType.ArrowClosed, color: "var(--color-text-muted)" },
            data: {
              saida: { origem: e.source, condition: e.condition },
              deVarias: saidasVisiveis(origem as FlowNode).length > 1,
              percorrida: percorridas?.has(e.id) ?? false,
            },
          },
        ];
      }),
    [desenho, setaSelecionada, percorridas],
  );

  // Passo novo ou removido: o quadro volta a mostrar tudo. No celular tudo não cabe: mostra o começo, ou o passo novo.
  const ids = desenho.nos.map((n) => n.id).join(",");
  const antes = useRef<string[]>([]);
  const atual = useRef(desenho);
  useEffect(() => {
    atual.current = desenho;
  });
  useEffect(() => {
    const id = window.setTimeout(() => {
      const { nos, setas } = atual.current;
      const novo = antes.current.length > 0 ? nos.filter((n) => !antes.current.includes(n.id)) : [];
      antes.current = nos.map((n) => n.id);
      let foco: string[] | null = null;
      if (window.innerWidth < 640 && nos.length > 2 && !somenteLeitura) {
        const alvo = novo.length === 1 ? novo[0]!.id : null;
        foco = alvo
          ? [alvo, ...setas.filter((e) => e.target === alvo).map((e) => e.source)]
          : [...nos]
              .sort((x, y) => x.position.x - y.position.x)
              .slice(0, 2)
              .map((n) => n.id);
      }
      void fitView({
        ...ENQUADRE,
        duration: 250,
        ...(foco ? { nodes: foco.map((i) => ({ id: i })) } : {}),
      });
    }, 30);
    return () => window.clearTimeout(id);
  }, [ids, fitView, somenteLeitura]);

  const saidaDo = useCallback(
    (noId: string | null, handleId: string | null | undefined): Saida | null => {
      const no = desenho.nos.find((n) => n.id === noId);
      const ramo = no && saidasVisiveis(no as FlowNode).find((s) => s.id === handleId);
      return no && ramo ? { origem: no.id, condition: ramo.condition } : null;
    },
    [desenho],
  );

  return (
    <AcoesDoQuadro.Provider value={{ ...acoes, somenteLeitura }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodesDraggable={!somenteLeitura}
        nodesConnectable={!somenteLeitura}
        elementsSelectable={!somenteLeitura}
        nodeTypes={TIPOS_DE_NO}
        edgeTypes={TIPOS_DE_SETA}
        onNodesChange={(mudancas) => {
          const novas = new Map(
            mudancas.flatMap((m) =>
              m.type === "position" && m.position ? [[m.id, m.position] as const] : [],
            ),
          );
          if (novas.size === 0) return;
          onMudar(
            {
              ...desenho,
              nos: desenho.nos.map((n) => {
                const p = novas.get(n.id);
                return p ? { ...n, position: { x: p.x, y: p.y + subida(n) } } : n;
              }),
            },
            false,
          );
        }}
        onEdgeClick={(_, e) => onSelecionarSeta(e.id)}
        onPaneClick={() => onSelecionarSeta(null)}
        onConnect={(c) => {
          const saida = saidaDo(c.source, c.sourceHandle);
          if (saida) onMudar(ligar(desenho, saida, c.target));
        }}
        // Arrastar da saída e soltar no vazio abre a escolha do próximo passo, como no n8n.
        onConnectEnd={(_, estado) => {
          if (estado.toNode || estado.fromHandle?.type !== "source") return;
          const saida = saidaDo(estado.fromNode?.id ?? null, estado.fromHandle.id);
          if (saida) acoes.adicionar(saida);
        }}
        deleteKeyCode={null}
        fitView
        fitViewOptions={ENQUADRE}
        minZoom={0.3}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
        className="bg-background"
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.5}
          color="var(--color-border-strong)"
        />
        <Controls showInteractive={false} position="bottom-left" />
      </ReactFlow>
    </AcoesDoQuadro.Provider>
  );
}

export function Quadro(props: Props) {
  return (
    <ReactFlowProvider>
      <QuadroInterno {...props} />
    </ReactFlowProvider>
  );
}
