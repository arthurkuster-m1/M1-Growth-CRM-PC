"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import {
  EtapasDoFluxoProvider,
  useEtapasDoFluxo,
} from "@/app/app/ai/followups/[id]/_components/EtapasDoFluxo";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useDuplicarAutomacao, useExcluirAutomacao } from "@/hooks/automacoes/useAutomacoes";
import type { FollowupFlowDetailRow } from "@/hooks/followup/useFollowupFlow";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { configInicialDoGatilho, gatilhoDoConfig } from "@/lib/automation/catalogo-de-gatilhos";
import { identidadeDoPasso } from "@/lib/automation/catalogo-de-passos";
import {
  abrirDesenho,
  arrumar,
  comConfig,
  fecharDesenho,
  inserirPasso,
  mesmaSaida,
  novoId,
  passosIncompletos,
  removerPasso,
  saidasVisiveis,
  type Desenho,
  type Saida,
} from "@/lib/automation/editor-de-fluxo";
import {
  condicaoSugerida,
  erroDoGatilho,
  gravarGatilhoDeEvento,
  lerGatilhoDeEvento,
} from "@/lib/automation/gatilho-do-fluxo";
import type { FlowGraph, FlowNode } from "@/lib/followup/graph-schema";
import {
  validateFlowForPublish,
  type PublishValidationError,
} from "@/lib/followup/validate-publish";
import { fraseDaCondicao } from "@/lib/followup/vocabulario";
import { ArrowLeft, ArrowsClockwise, DotsThree, Plus, Warning } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { ConfirmarExclusao } from "../ConfirmarExclusao";
import { Execucoes } from "../Execucoes";
import { GavetaDeGatilhos, GavetaDePassos } from "../Gaveta";
import { Opcional } from "./FormularioDoGatilho";
import { JanelaDoGatilho, JanelaDoPasso } from "./JanelaDoPasso";
import { Quadro, type AparenciaDoNo } from "./Quadro";
import { resumoDoGatilho, resumoDoPasso } from "./resumo";

type Config = Record<string, unknown>;
type Politica = FollowupFlowDetailRow["handoff_policy"];

const POLITICAS: Record<Politica, string> = {
  pause: "Pausar e continuar depois que a conversa voltar para a IA",
  cancel: "Parar de vez",
  allow: "Seguir mesmo assim",
};

/** O que a validação diz em termos de grafo, dito para quem está olhando o diagrama. */
const FRASE_DO_ERRO: Partial<Record<PublishValidationError["code"], string>> = {
  unreachable_node: "Este passo não está ligado a nada. Ligue-o a outro passo ou exclua.",
};

export function EditorDeAutomacao({ flow }: { flow: FollowupFlowDetailRow }) {
  return (
    <EtapasDoFluxoProvider>
      <Editor flow={flow} />
    </EtapasDoFluxoProvider>
  );
}

function Editor({ flow }: { flow: FollowupFlowDetailRow }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { etapas, nomes } = useEtapasDoFluxo();
  const nomesDasEtapas = useMemo(
    () => new Map(etapas.map((e) => [e.stageId, e.stageName])),
    [etapas],
  );

  const inicial = useMemo(() => abrirDesenho(flow.draft_graph), [flow.draft_graph]);
  const [desenho, setDesenho] = useState<Desenho>(inicial.desenho);
  const [settings, setSettings] = useState<FlowGraph["settings"]>(inicial.settings);
  const [gatilho, setGatilho] = useState<Config>(flow.trigger_config);
  const [nome, setNome] = useState(flow.name);
  const [politica, setPolitica] = useState<Politica>(flow.handoff_policy);
  const [ligada, setLigada] = useState(flow.status === "active");
  const [versaoAnterior, setVersaoAnterior] = useState(flow.previous_version_id);
  const [mudou, setMudou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [passado, setPassado] = useState<Desenho[]>([]);

  const [vista, setVista] = useState<"editor" | "execucoes">("editor");
  const [aberto, setAberto] = useState<string | null>(null);
  const [adicionando, setAdicionando] = useState<Saida | null>(null);
  const [trocandoGatilho, setTrocandoGatilho] = useState(false);
  const [seta, setSeta] = useState<string | null>(null);
  const [ajustes, setAjustes] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  /** Só depois da primeira tentativa de ligar o desenho aponta os erros de publicação. */
  const [errosDoServidor, setErrosDoServidor] = useState<PublishValidationError[]>([]);

  const duplicarFluxo = useDuplicarAutomacao();
  const excluirFluxo = useExcluirAutomacao();

  // Cada mudança conta: o que foi salvo só vira "sem mudanças" se ninguém mexeu enquanto salvava.
  const edicao = useRef(0);
  const marcarMudanca = useCallback(() => {
    edicao.current += 1;
    setMudou(true);
    setErrosDoServidor([]);
  }, []);
  const mudarDesenho = useCallback(
    (novo: Desenho, lembrar = true) => {
      if (lembrar) setPassado((p) => [...p.slice(-29), desenho]);
      setDesenho(novo);
      marcarMudanca();
    },
    [desenho, marcarMudanca],
  );
  const desfazer = useCallback(() => {
    const anterior = passado.at(-1);
    if (!anterior) return;
    setPassado((p) => p.slice(0, -1));
    setDesenho(anterior);
    setAberto(null);
    marcarMudanca();
  }, [passado, marcarMudanca]);

  useEffect(() => {
    if (!mudou) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [mudou]);

  // ─── o que falta ───────────────────────────────────────────────────────────

  const problemas = useMemo(() => {
    const m = new Map<string, string>();
    const idDoGatilho = desenho.nos.find((n) => n.type === "trigger")?.id ?? "gatilho";
    const doGatilho = erroDoGatilho(gatilho);
    if (doGatilho) m.set(idDoGatilho, doGatilho);
    for (const [id, motivo] of passosIncompletos(desenho.nos)) m.set(id, motivo);
    for (const e of errosDoServidor) {
      const id = e.node_id ?? idDoGatilho;
      if (!m.has(id)) m.set(id, FRASE_DO_ERRO[e.code] ?? e.message);
    }
    return m;
  }, [desenho.nos, gatilho, errosDoServidor]);

  const aparencias = useMemo(() => {
    const m = new Map<string, AparenciaDoNo>();
    for (const no of desenho.nos) {
      const problema = problemas.get(no.id) ?? null;
      if (no.type === "trigger") {
        const g = gatilhoDoConfig(gatilho);
        m.set(no.id, {
          icone: g?.icone ?? "Lightning",
          cor: g?.categoria ?? "outras",
          titulo: g?.titulo ?? "Escolher gatilho",
          resumo: g ? resumoDoGatilho(gatilho, nomesDasEtapas) : null,
          problema,
          saidas: [""],
        });
        continue;
      }
      const id = identidadeDoPasso(no.type, no.config);
      m.set(no.id, {
        icone: id.icone,
        cor: id.grupo,
        titulo: no.label || id.titulo,
        resumo: problema ? null : resumoDoPasso(no, nomesDasEtapas),
        problema,
        saidas: saidasVisiveis(no as unknown as FlowNode).map(
          (s) =>
            s.label ??
            (s.check ? fraseDaCondicao(s.check.field, s.check.op, s.check.value, nomes) : "Outros"),
        ),
      });
    }
    return m;
  }, [desenho.nos, gatilho, nomesDasEtapas, nomes, problemas]);

  // ─── salvar e ligar ────────────────────────────────────────────────────────

  /** `false` = não salvou, e a tela já disse por quê. */
  const gravar = async (): Promise<boolean> => {
    const incompletos = passosIncompletos(desenho.nos);
    const primeiro = desenho.nos.find((n) => incompletos.has(n.id) && n.type !== "trigger");
    if (primeiro) {
      setAberto(primeiro.id);
      toast.error("Falta preencher este passo para salvar.");
      return false;
    }
    if (!nome.trim()) {
      toast.error("Dê um nome para a automação.");
      return false;
    }
    const edicaoSalva = edicao.current;
    try {
      const { data } = await apiClient.patch<{ data: FollowupFlowDetailRow }>(
        `/api/v1/ai/followup-flows/${flow.id}`,
        {
          name: nome.trim(),
          draft_graph: fecharDesenho(desenho, settings),
          trigger_config: gatilho,
          handoff_policy: politica,
        },
      );
      if (edicao.current === edicaoSalva) {
        setMudou(false);
        // A resposta traz o segredo do webhook já cifrado: a tela para de carregar o texto aberto.
        if (data.draft_graph) setDesenho(abrirDesenho(data.draft_graph).desenho);
        setPassado([]);
      }
      void qc.invalidateQueries({ queryKey: ["automacoes"] });
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    }
  };

  const conferir = (): boolean => {
    const doGatilho = erroDoGatilho(gatilho);
    if (doGatilho) {
      if (gatilhoDoConfig(gatilho)) setAberto(desenho.nos.find((n) => n.type === "trigger")!.id);
      else setTrocandoGatilho(true);
      toast.error(doGatilho);
      return false;
    }
    if (desenho.nos.length < 2) {
      toast.error("Adicione ao menos um passo.");
      return false;
    }
    if (passosIncompletos(desenho.nos).size > 0) return true; // `gravar` abre o passo que falta
    const r = validateFlowForPublish(fecharDesenho(desenho, settings), {
      surface: flow.surface,
      eventoDoGatilho: lerGatilhoDeEvento(gatilho)?.evento,
      exigeModeloForaDaJanela: false, // depende dos canais: quem confere é o servidor
    });
    if (r.ok) return true;
    mostrarErros(r.errors);
    return false;
  };

  const mostrarErros = (erros: PublishValidationError[]) => {
    setErrosDoServidor(erros);
    setVista("editor");
    const e = erros[0];
    toast.error("Ainda não dá para ligar.", {
      description: e ? (FRASE_DO_ERRO[e.code] ?? e.message) : undefined,
    });
  };

  const publicar = async (): Promise<boolean> => {
    try {
      await apiClient.post(`/api/v1/ai/followup-flows/${flow.id}/publish`, {});
      void qc.invalidateQueries({ queryKey: ["automacoes"] });
      return true;
    } catch (e) {
      const erros =
        e instanceof ApiError && e.code === "validation_failed"
          ? (e.details?.errors as PublishValidationError[] | undefined)
          : undefined;
      if (erros?.length) mostrarErros(erros);
      else showApiError(e);
      return false;
    }
  };

  const executar = async (fn: () => Promise<void>) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await fn();
    } finally {
      setOcupado(false);
    }
  };

  const salvar = () =>
    executar(async () => {
      if (ligada && !conferir()) return;
      if (!(await gravar())) return;
      if (!ligada) {
        toast.success("Salvo. Ligue quando quiser que comece a funcionar.");
      } else if (await publicar()) {
        toast.success("Salvo. A versão nova já está valendo.");
      }
    });

  const ligar = (querLigada: boolean) =>
    executar(async () => {
      if (!querLigada) {
        try {
          await apiClient.post(`/api/v1/ai/followup-flows/${flow.id}/disable`, {});
          setLigada(false);
          void qc.invalidateQueries({ queryKey: ["automacoes"] });
          toast.success("Automação desligada.");
        } catch (e) {
          showApiError(e);
        }
        return;
      }
      if (!conferir() || !(await gravar()) || !(await publicar())) return;
      setLigada(true);
      toast.success("Automação ligada.");
    });

  const voltarVersao = () =>
    executar(async () => {
      if (!versaoAnterior) return;
      try {
        await apiClient.post(`/api/v1/ai/followup-flows/${flow.id}/rollback`, {
          version_id: versaoAnterior,
        });
        const { data } = await apiClient.get<{ data: FollowupFlowDetailRow }>(
          `/api/v1/ai/followup-flows/${flow.id}`,
        );
        const lido = abrirDesenho(data.draft_graph);
        setDesenho(lido.desenho);
        setSettings(lido.settings);
        setPassado([]);
        setMudou(false);
        setVersaoAnterior(null);
        toast.success("Voltou para a versão anterior.");
      } catch (e) {
        showApiError(e);
      }
    });

  // ─── passos ────────────────────────────────────────────────────────────────

  const duplicarPasso = (id: string) => {
    const no = desenho.nos.find((n) => n.id === id);
    const saida = no && saidasVisiveis(no as unknown as FlowNode)[0];
    if (!no || !saida) return;
    mudarDesenho(
      inserirPasso(
        desenho,
        { origem: id, condition: saida.condition },
        {
          id: novoId("passo", desenho.nos),
          type: no.type,
          label: no.label,
          config: structuredClone(no.config),
        },
      ),
    );
  };

  const excluirPasso = (id: string) => {
    setAberto(null);
    mudarDesenho(removerPasso(desenho, id));
  };

  const noAberto = desenho.nos.find((n) => n.id === aberto) ?? null;
  const semGatilho = !gatilhoDoConfig(gatilho);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-card px-3 py-2 sm:px-4">
        <Button asChild variant="ghost" size="icon" className="h-11 w-11 shrink-0">
          <Link
            href="/app/automacoes"
            aria-label="Voltar para as automações"
            onClick={(e) => {
              if (mudou && !window.confirm("Há mudanças que não foram salvas. Sair mesmo assim?")) {
                e.preventDefault();
              }
            }}
          >
            <ArrowLeft size={20} aria-hidden />
          </Link>
        </Button>
        <Input
          value={nome}
          maxLength={80}
          aria-label="Nome da automação"
          onChange={(e) => {
            setNome(e.target.value);
            marcarMudanca();
          }}
          className="h-11 min-w-0 flex-1 border-transparent bg-transparent text-base font-semibold shadow-none hover:border-border sm:max-w-sm"
        />
        <div
          role="tablist"
          className="order-last flex w-full rounded-full bg-secondary p-1 sm:order-none sm:mx-auto sm:w-auto"
        >
          {(
            [
              ["editor", "Editor"],
              ["execucoes", "Execuções"],
            ] as const
          ).map(([v, rotulo]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={vista === v}
              onClick={() => setVista(v)}
              className={cn(
                "h-9 flex-1 rounded-full px-5 text-sm font-medium transition-colors",
                vista === v
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>
        <label className="flex h-11 cursor-pointer items-center gap-2 text-sm font-medium">
          <span
            className={cn("hidden sm:inline", ligada ? "text-success-fg" : "text-muted-foreground")}
          >
            {ligada ? "Ligada" : "Desligada"}
          </span>
          <Switch
            checked={ligada}
            disabled={ocupado}
            onCheckedChange={ligar}
            aria-label={ligada ? "Desligar automação" : "Ligar automação"}
            data-testid="ligar-automacao"
          />
        </label>
        <Button
          type="button"
          className="h-11"
          disabled={!mudou || ocupado}
          onClick={salvar}
          data-testid="salvar-automacao"
        >
          {ocupado ? "Salvando…" : mudou ? "Salvar" : "Salvo"}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11"
              aria-label="Mais opções"
            >
              <DotsThree size={22} aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-56">
            <DropdownMenuItem onSelect={() => setAjustes(true)}>
              Ajustes da automação
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={mudou}
              onSelect={() =>
                duplicarFluxo.mutate(flow.id, {
                  onSuccess: (n) => router.push(`/app/automacoes/${n.id}`),
                })
              }
            >
              Duplicar
            </DropdownMenuItem>
            {versaoAnterior && (
              <DropdownMenuItem onSelect={() => void voltarVersao()}>
                Voltar para a versão anterior
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onSelect={() => setExcluindo(true)}>
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {vista === "execucoes" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mx-auto max-w-3xl">
            <Execucoes automacaoId={flow.id} />
          </div>
        </div>
      ) : (
        <div className="relative min-h-0 flex-1" data-testid="quadro-da-automacao">
          <Quadro
            desenho={desenho}
            aparencias={aparencias}
            selecionado={aberto}
            setaSelecionada={seta}
            onSelecionarSeta={setSeta}
            onMudar={(d, lembrar) => mudarDesenho(d, lembrar)}
            abrir={(id) => {
              const eGatilho = desenho.nos.find((n) => n.id === id)?.type === "trigger";
              if (eGatilho && semGatilho) setTrocandoGatilho(true);
              else setAberto(id);
            }}
            duplicar={duplicarPasso}
            excluir={excluirPasso}
            adicionar={(s) => (semGatilho ? setTrocandoGatilho(true) : setAdicionando(s))}
            soltar={(id) => {
              setSeta(null);
              mudarDesenho({ ...desenho, setas: desenho.setas.filter((e) => e.id !== id) });
            }}
          />
          <div className="absolute top-3 right-3 flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 bg-card"
              disabled={passado.length === 0}
              onClick={desfazer}
            >
              Desfazer
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 bg-card"
              disabled={desenho.nos.length < 2}
              onClick={() => mudarDesenho(arrumar(desenho))}
            >
              <ArrowsClockwise size={16} aria-hidden className="mr-1.5" />
              Organizar
            </Button>
          </div>
          {!semGatilho && desenho.nos.length > 1 && (
            <Button
              type="button"
              size="icon"
              aria-label="Adicionar passo no fim"
              title="Adicionar passo no fim"
              className="absolute right-3 bottom-4 h-12 w-12 rounded-full shadow-md"
              onClick={() => {
                const solta = primeiraSaidaSolta(desenho);
                if (solta) setAdicionando(solta);
                else toast("Use o + em uma das ligações para inserir um passo.");
              }}
            >
              <Plus size={22} aria-hidden />
            </Button>
          )}
          {problemas.size > 0 && desenho.nos.length > 1 && (
            <p
              role="status"
              className="pointer-events-none absolute bottom-4 left-1/2 flex w-max max-w-[60%] -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm shadow-sm"
            >
              <Warning size={16} aria-hidden className="shrink-0 text-warning-fg" />
              {problemas.size === 1
                ? "1 passo precisa de atenção"
                : `${problemas.size} passos precisam de atenção`}
            </p>
          )}
        </div>
      )}

      <GavetaDeGatilhos
        aberta={trocandoGatilho}
        onFechar={() => setTrocandoGatilho(false)}
        onEscolher={(g) => {
          const base = configInicialDoGatilho(g);
          const evento = lerGatilhoDeEvento(base);
          setGatilho(
            evento
              ? gravarGatilhoDeEvento({ ...evento, condicoes: condicaoSugerida(evento.evento) })
              : base,
          );
          marcarMudanca();
          setAberto(desenho.nos.find((n) => n.type === "trigger")!.id);
        }}
      />
      <GavetaDePassos
        aberta={adicionando !== null}
        onFechar={() => setAdicionando(null)}
        onEscolher={(p) => {
          if (!adicionando) return;
          const id = novoId("passo", desenho.nos);
          mudarDesenho(
            inserirPasso(desenho, adicionando, {
              id,
              type: p.tipo,
              label: p.titulo,
              config: p.config(),
            }),
          );
          setAberto(id);
        }}
      />

      {noAberto?.type === "trigger" && !trocandoGatilho && (
        <JanelaDoGatilho
          config={gatilho}
          problema={problemas.get(noAberto.id) ?? null}
          onChange={(c) => {
            setGatilho(c);
            marcarMudanca();
          }}
          onTrocar={() => {
            setAberto(null);
            setTrocandoGatilho(true);
          }}
          onFechar={() => setAberto(null)}
        />
      )}
      {noAberto && noAberto.type !== "trigger" && (
        <JanelaDoPasso
          key={noAberto.id}
          no={noAberto}
          problema={problemas.get(noAberto.id) ?? null}
          ramosLigados={saidasVisiveis(noAberto as unknown as FlowNode)
            .filter((s) =>
              desenho.setas.some((e) =>
                mesmaSaida({ origem: noAberto.id, condition: s.condition }, e),
              ),
            )
            .map((s) => s.id)}
          deFollowup={flow.surface === "followup"}
          onNome={(label) =>
            mudarDesenho(
              {
                ...desenho,
                nos: desenho.nos.map((n) => (n.id === noAberto.id ? { ...n, label } : n)),
              },
              false,
            )
          }
          onChange={(c) => mudarDesenho(comConfig(desenho, noAberto.id, c), false)}
          onExcluir={() => excluirPasso(noAberto.id)}
          onFechar={() => setAberto(null)}
        />
      )}

      <Dialog open={ajustes} onOpenChange={setAjustes}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajustes da automação</DialogTitle>
            <DialogDescription>Valem para a automação inteira, depois de salvar.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="politica">Se uma pessoa da equipe assumir a conversa</Label>
            <Select
              value={politica}
              onValueChange={(v) => {
                setPolitica(v as Politica);
                marcarMudanca();
              }}
            >
              <SelectTrigger id="politica">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(POLITICAS) as Politica[]).map((p) => (
                  <SelectItem key={p} value={p}>
                    {POLITICAS[p]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Opcional
            id="somente-interno"
            titulo="Nunca falar com o cliente"
            texto="Trava de segurança: com isto, a automação não liga se tiver um passo que envia mensagem."
            ligado={settings?.somente_interno === true}
            onLigar={(l) => {
              const { somente_interno: _antes, ...resto } = settings ?? {
                max_tentativas_pergunta: 3,
              };
              setSettings(l ? { ...resto, somente_interno: true } : resto);
              marcarMudanca();
            }}
          />
          <Button type="button" className="h-11" onClick={() => setAjustes(false)}>
            Concluir
          </Button>
        </DialogContent>
      </Dialog>

      <ConfirmarExclusao
        nome={nome}
        aberta={excluindo}
        onFechar={() => setExcluindo(false)}
        onConfirmar={() =>
          excluirFluxo.mutate(
            { id: flow.id, origem: "fluxo" },
            {
              onSuccess: () => {
                setMudou(false);
                router.push("/app/automacoes");
              },
            },
          )
        }
      />
    </div>
  );
}

/** A saída solta do passo mais à direita: onde a automação continua. */
function primeiraSaidaSolta(d: Desenho): Saida | null {
  for (const no of [...d.nos].sort((a, b) => b.position.x - a.position.x)) {
    for (const s of saidasVisiveis(no as unknown as FlowNode)) {
      const saida = { origem: no.id, condition: s.condition };
      if (!d.setas.some((e) => mesmaSaida(saida, e))) return saida;
    }
  }
  return null;
}
