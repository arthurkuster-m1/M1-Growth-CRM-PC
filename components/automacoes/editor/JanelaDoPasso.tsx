"use client";

import { useEffect, useRef, useState } from "react";

import { ActionConfigForm, type ActionItem } from "@/app/app/webhooks/_components/ActionConfigForm";
import { ActionForm } from "@/app/app/ai/followups/[id]/_components/forms/ActionForm";
import { ClassifyForm } from "@/app/app/ai/followups/[id]/_components/forms/ClassifyForm";
import { ConditionForm } from "@/app/app/ai/followups/[id]/_components/forms/ConditionForm";
import { EditLeadTagForm } from "@/app/app/ai/followups/[id]/_components/forms/EditLeadTagForm";
import { EndForm } from "@/app/app/ai/followups/[id]/_components/forms/EndForm";
import { InternalTaskForm } from "@/app/app/ai/followups/[id]/_components/forms/InternalTaskForm";
import { MatchReplyForm } from "@/app/app/ai/followups/[id]/_components/forms/MatchReplyForm";
import { MoveLeadForm } from "@/app/app/ai/followups/[id]/_components/forms/MoveLeadForm";
import { RepeatForm } from "@/app/app/ai/followups/[id]/_components/forms/RepeatForm";
import { WaitForm } from "@/app/app/ai/followups/[id]/_components/forms/WaitForm";
import type { ConfigOf } from "@/app/app/ai/followups/[id]/_components/forms/shared";
import { CampoDeTempo } from "@/components/automacoes/CampoDeTempo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { gatilhoDoConfig } from "@/lib/automation/catalogo-de-gatilhos";
import { identidadeDoPasso, passoPorId } from "@/lib/automation/catalogo-de-passos";
import type { NoDoEditor } from "@/lib/automation/editor-de-fluxo";
import { avisoDoGatilho } from "@/lib/automation/gatilho-do-fluxo";
import { Lightning, PencilSimple, Play, Trash, Warning } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { Selo, type COR } from "../icones";
import { UsarVariavel } from "../Dados";
import { FormularioDoGatilho } from "./FormularioDoGatilho";

type Config = Record<string, unknown>;
type Painel = "entrada" | "configurar" | "saida";

/** Escreve num campo controlado pelo React como se a pessoa tivesse digitado, no lugar do cursor. */
function inserirNoCampo(campo: HTMLInputElement | HTMLTextAreaElement, texto: string) {
  const inicio = campo.selectionStart ?? campo.value.length;
  const fim = campo.selectionEnd ?? campo.value.length;
  const tipo =
    campo instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(tipo, "value")!.set!.call(
    campo,
    campo.value.slice(0, inicio) + texto + campo.value.slice(fim),
  );
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.focus();
  campo.setSelectionRange(inicio + texto.length, inicio + texto.length);
}

const SeloDeGatilho = ({ className }: { className: string }) => (
  <span
    data-testid="selo-gatilho"
    className={cn(
      "flex w-fit shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1 text-sm font-semibold text-primary-foreground",
      className,
    )}
  >
    <Lightning size={14} weight="fill" aria-hidden />
    Gatilho
  </span>
);

const ACEITA_VARIAVEIS = "[data-aceita-variaveis]";

/**
 * A janela do passo, em três partes como no n8n: o que entra, a configuração e o que sai. No celular as três viram
 * abas. O título, no topo, é o nome do passo no diagrama e se edita ali mesmo.
 */
function Janela({
  icone,
  cor,
  nome,
  onNome,
  descricao,
  gatilho = false,
  problema,
  entrada,
  saida,
  executar,
  excluir,
  onFechar,
  children,
}: {
  icone: string;
  cor: keyof typeof COR;
  nome: string;
  onNome: (nome: string) => void;
  descricao: string;
  gatilho?: boolean;
  problema: string | null;
  entrada?: React.ReactNode;
  saida: React.ReactNode;
  executar: { rotulo: string; ocupado: boolean; bloqueado?: boolean; fazer: () => void };
  excluir?: () => void;
  onFechar: () => void;
  children: React.ReactNode;
}) {
  const [titulo, setTitulo] = useState(nome);
  const [painel, setPainel] = useState<Painel>("configurar");
  const [temCampo, setTemCampo] = useState(false);
  // Em estado, e não em ref: a janela só monta o conteúdo um instante depois de abrir.
  const [meio, setMeio] = useState<HTMLElement | null>(null);
  const ultimo = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  // Os formulários mudam de campos conforme a escolha, e alguns só aparecem depois de carregar.
  useEffect(() => {
    if (!meio) return;
    const olhar = () => setTemCampo(meio.querySelector(ACEITA_VARIAVEIS) !== null);
    const vigia = new MutationObserver(olhar);
    vigia.observe(meio, { childList: true, subtree: true });
    olhar();
    return () => vigia.disconnect();
  }, [meio]);

  const usar = (chave: string) => {
    const campos = [
      ...(meio?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(ACEITA_VARIAVEIS) ?? []),
    ];
    const campo =
      ultimo.current && campos.includes(ultimo.current) ? ultimo.current : (campos.at(-1) ?? null);
    if (!campo) return;
    setPainel("configurar");
    // No celular o campo estava escondido na outra aba: só recebe o foco depois de aparecer.
    requestAnimationFrame(() => inserirNoCampo(campo, `{{${chave}}}`));
  };

  const abas: Array<[Painel, string]> = [
    ...(entrada ? [["entrada", "Entrada"] as [Painel, string]] : []),
    ["configurar", "Configurar"],
    ["saida", "Saída"],
  ];
  const coluna = (p: Painel) =>
    cn("min-h-0 overflow-y-auto p-4", painel === p ? "block" : "hidden", "lg:block");

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent
        data-testid="janela-do-passo"
        className={cn(
          "flex h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden bg-card p-0 lg:h-[min(860px,calc(100dvh-3rem))]",
          entrada ? "max-w-[1240px]" : "max-w-5xl",
        )}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <header className="flex items-center gap-3 border-b border-border p-3 pr-14 sm:p-4 sm:pr-14">
          <Selo icone={icone} cor={cor} size={44} />
          <div className="min-w-0 flex-1">
            <DialogTitle className="sr-only">{titulo || nome}</DialogTitle>
            <div className="group relative inline-block max-w-full align-top">
              <Input
                value={titulo}
                maxLength={60}
                aria-label="Título do passo"
                data-testid="titulo-do-passo"
                onChange={(e) => {
                  setTitulo(e.target.value);
                  onNome(e.target.value.trim());
                }}
                onBlur={() => !titulo.trim() && setTitulo(nome)}
                className="[field-sizing:content] h-11 max-w-full min-w-32 border-transparent bg-transparent pr-9 pl-2 text-lg font-semibold shadow-none hover:border-border"
              />
              <PencilSimple
                size={16}
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground"
              />
            </div>
            <DialogDescription className={cn("truncate px-2", gatilho && "hidden sm:block")}>
              {descricao}
            </DialogDescription>
            {/* No celular o selo desce: ao lado, ele comeria o título. */}
            {gatilho && <SeloDeGatilho className="mx-2 sm:hidden" />}
          </div>
          {gatilho && <SeloDeGatilho className="hidden sm:flex" />}
        </header>

        <div role="tablist" className="flex gap-1 border-b border-border p-2 lg:hidden">
          {abas.map(([id, rotulo]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={painel === id}
              onClick={() => setPainel(id)}
              className={cn(
                "h-11 flex-1 rounded-lg text-sm font-medium",
                painel === id ? "bg-deep text-deep-foreground" : "bg-secondary",
              )}
            >
              {rotulo}
            </button>
          ))}
        </div>

        <div
          className={cn(
            "grid min-h-0 flex-1 [&_.text-xs]:text-sm",
            entrada
              ? "lg:grid-cols-[300px_minmax(0,1fr)_320px]"
              : "lg:grid-cols-[minmax(0,1fr)_360px]",
          )}
        >
          {entrada && (
            <section aria-label="Entrada" className={cn(coluna("entrada"), "bg-secondary/40")}>
              <h3 className="mb-3 hidden font-semibold lg:block">Entrada</h3>
              <UsarVariavel.Provider value={temCampo ? usar : null}>
                {entrada}
              </UsarVariavel.Provider>
            </section>
          )}
          <section
            ref={setMeio}
            aria-label="Configuração"
            className={cn(coluna("configurar"), "space-y-5 lg:border-x lg:border-border lg:p-5")}
            onFocusCapture={(e) => {
              const alvo = e.target as HTMLElement;
              if (alvo.matches(ACEITA_VARIAVEIS)) {
                ultimo.current = alvo as HTMLInputElement | HTMLTextAreaElement;
              }
            }}
          >
            {children}
            {problema && (
              <p
                role="status"
                className="flex items-start gap-2 rounded-xl bg-warning-bg p-3 text-sm text-warning-fg"
              >
                <Warning size={18} aria-hidden className="mt-px shrink-0" />
                {problema}
              </p>
            )}
          </section>
          <section aria-label="Saída" className={cn(coluna("saida"), "bg-secondary/40")}>
            <h3 className="mb-3 hidden font-semibold lg:block">Saída</h3>
            {saida}
          </section>
        </div>

        <footer className="flex items-center gap-2 border-t border-border p-3">
          {excluir && (
            <Button
              type="button"
              variant="ghost"
              className="h-11 px-3 text-destructive"
              onClick={excluir}
              aria-label="Excluir passo"
            >
              <Trash size={18} aria-hidden />
              <span className="ml-1 hidden sm:inline">Excluir</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="ml-auto h-11"
            disabled={executar.ocupado || executar.bloqueado}
            onClick={() => {
              executar.fazer();
              setPainel("saida");
            }}
            data-testid="executar-passo"
          >
            <Play size={16} aria-hidden className="mr-1.5" />
            {executar.ocupado ? "Executando…" : executar.rotulo}
          </Button>
          <Button type="button" className="h-11" onClick={onFechar} data-testid="concluir-passo">
            Concluir
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

export function JanelaDoGatilho({
  config,
  nome,
  problema,
  incompleto,
  executando,
  saida,
  onNome,
  onExecutar,
  onChange,
  onTrocar,
  onFechar,
}: {
  config: Config;
  nome: string;
  problema: string | null;
  incompleto: boolean;
  executando: boolean;
  saida: React.ReactNode;
  onNome: (nome: string) => void;
  onExecutar: () => void;
  onChange: (c: Config) => void;
  onTrocar: () => void;
  onFechar: () => void;
}) {
  const g = gatilhoDoConfig(config);
  return (
    <Janela
      icone={g?.icone ?? "Lightning"}
      cor={g?.categoria ?? "outras"}
      nome={nome}
      onNome={onNome}
      descricao={g?.descricao || "O acontecimento que faz a automação começar."}
      gatilho
      problema={problema ?? avisoDoGatilho(config)}
      saida={saida}
      executar={{
        rotulo: "Buscar leads",
        ocupado: executando,
        bloqueado: incompleto,
        fazer: onExecutar,
      }}
      onFechar={onFechar}
    >
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
        <p className="min-w-0 text-sm">
          <span className="block text-muted-foreground">Começa com</span>
          <span className="block truncate font-medium">{g?.titulo ?? "Gatilho"}</span>
        </p>
        <Button type="button" variant="outline" className="h-11 shrink-0" onClick={onTrocar}>
          Trocar
        </Button>
      </div>
      <FormularioDoGatilho config={config} onChange={onChange} />
    </Janela>
  );
}

export function JanelaDoPasso({
  no,
  problema,
  ramosLigados,
  deFollowup,
  entrada,
  saida,
  executando,
  semEntrada,
  onExecutar,
  onNome,
  onChange,
  onExcluir,
  onFechar,
}: {
  no: NoDoEditor;
  problema: string | null;
  ramosLigados: string[];
  deFollowup: boolean;
  entrada: React.ReactNode;
  saida: React.ReactNode;
  executando: boolean;
  semEntrada: boolean;
  onExecutar: () => void;
  onNome: (nome: string) => void;
  onChange: (c: Config) => void;
  onExcluir: () => void;
  onFechar: () => void;
}) {
  const id = identidadeDoPasso(no.type, no.config);
  return (
    <Janela
      icone={id.icone}
      cor={id.grupo}
      nome={no.label || id.titulo}
      onNome={(n) => onNome(n || id.titulo)}
      descricao={passoPorId(id.id)?.descricao ?? "Passo da automação."}
      problema={problema}
      entrada={entrada}
      saida={saida}
      executar={{
        rotulo: "Executar passo",
        ocupado: executando,
        bloqueado: semEntrada || problema !== null,
        fazer: onExecutar,
      }}
      excluir={onExcluir}
      onFechar={onFechar}
    >
      <Formulario no={no} onChange={onChange} ramosLigados={ramosLigados} deFollowup={deFollowup} />
    </Janela>
  );
}

function Formulario({
  no,
  onChange,
  ramosLigados,
  deFollowup,
}: {
  no: NoDoEditor;
  onChange: (c: Config) => void;
  ramosLigados: string[];
  deFollowup: boolean;
}) {
  switch (no.type) {
    case "crm_action": {
      const action = (no.config as { action: ActionItem }).action;
      if ((action.type as string) === "ai_decide") {
        return (
          <p className="rounded-xl bg-info-bg p-3 text-sm text-info-fg">
            A IA escolhe entre as opções que vieram da automação antiga. Continua funcionando como
            está.
          </p>
        );
      }
      return <ActionConfigForm action={action} onChange={(a) => onChange({ action: a })} />;
    }
    case "wait": {
      const config = no.config as ConfigOf<"wait">;
      // A espera que a IA ajusta só existe em fluxo de follow-up; o resto é um tempo e pronto.
      if (config.mode !== "fixed" || deFollowup)
        return <WaitForm config={config} onChange={onChange} />;
      return (
        <CampoDeTempo
          id="esperar"
          rotulo="Esperar quanto tempo"
          minutos={Math.round(config.duration_ms / 60_000)}
          onChange={(m) => onChange({ mode: "fixed", duration_ms: m * 60_000 })}
          ajuda="De 5 minutos a 90 dias."
        />
      );
    }
    case "condition":
      return (
        <ConditionForm
          config={no.config as ConfigOf<"condition">}
          onChange={onChange}
          ramosLigados={ramosLigados}
        />
      );
    case "match_reply":
      return <MatchReplyForm config={no.config as ConfigOf<"match_reply">} onChange={onChange} />;
    case "ai_classify":
      return <ClassifyForm config={no.config as ConfigOf<"ai_classify">} onChange={onChange} />;
    case "repeat":
      return <RepeatForm config={no.config as ConfigOf<"repeat">} onChange={onChange} />;
    case "action":
      return <ActionForm config={no.config as ConfigOf<"action">} onChange={onChange} />;
    case "internal_task":
      return (
        <InternalTaskForm config={no.config as ConfigOf<"internal_task">} onChange={onChange} />
      );
    case "move_lead":
      return <MoveLeadForm config={no.config as ConfigOf<"move_lead">} onChange={onChange} />;
    case "edit_lead_tag":
      return (
        <EditLeadTagForm config={no.config as ConfigOf<"edit_lead_tag">} onChange={onChange} />
      );
    case "end":
      return <EndForm config={no.config as ConfigOf<"end">} onChange={onChange} />;
    default:
      return null;
  }
}
