"use client";

import { useState } from "react";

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
import { Label } from "@/components/ui/label";
import { gatilhoDoConfig } from "@/lib/automation/catalogo-de-gatilhos";
import { identidadeDoPasso, passoPorId } from "@/lib/automation/catalogo-de-passos";
import type { NoDoEditor } from "@/lib/automation/editor-de-fluxo";
import { avisoDoGatilho } from "@/lib/automation/gatilho-do-fluxo";
import { Trash, Warning } from "@/lib/ui/icons";

import { Selo, type COR } from "../icones";
import { FormularioDoGatilho } from "./FormularioDoGatilho";

type Config = Record<string, unknown>;

/** A janela no meio da tela: cabeçalho com ícone, corpo que rola e o botão de concluir sempre à vista. */
function Janela({
  icone,
  cor,
  titulo,
  descricao,
  problema,
  rodape,
  onFechar,
  children,
}: {
  icone: string;
  cor: keyof typeof COR;
  titulo: string;
  descricao: string;
  problema: string | null;
  rodape: React.ReactNode;
  onFechar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent
        data-testid="janela-do-passo"
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden bg-card p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <header className="flex items-center gap-3 border-b border-border p-4 pr-14 sm:p-5 sm:pr-14">
          <Selo icone={icone} cor={cor} size={44} />
          <div className="min-w-0">
            <DialogTitle className="truncate text-lg">{titulo}</DialogTitle>
            <DialogDescription>{descricao}</DialogDescription>
          </div>
        </header>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5 [&_.text-xs]:text-sm">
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
        </div>
        <footer className="flex items-center justify-between gap-2 border-t border-border p-3 sm:p-4">
          {rodape}
          <Button
            type="button"
            className="h-11 min-w-28"
            onClick={onFechar}
            data-testid="concluir-passo"
          >
            Concluir
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}

export function JanelaDoGatilho({
  config,
  problema,
  onChange,
  onTrocar,
  onFechar,
}: {
  config: Config;
  problema: string | null;
  onChange: (c: Config) => void;
  onTrocar: () => void;
  onFechar: () => void;
}) {
  const g = gatilhoDoConfig(config);
  return (
    <Janela
      icone={g?.icone ?? "Lightning"}
      cor={g?.categoria ?? "outras"}
      titulo={g?.titulo ?? "Gatilho"}
      descricao={g?.descricao || "O acontecimento que faz a automação começar."}
      problema={problema ?? avisoDoGatilho(config)}
      onFechar={onFechar}
      rodape={
        <Button type="button" variant="outline" className="h-11" onClick={onTrocar}>
          Trocar gatilho
        </Button>
      }
    >
      <FormularioDoGatilho config={config} onChange={onChange} />
    </Janela>
  );
}

export function JanelaDoPasso({
  no,
  problema,
  ramosLigados,
  deFollowup,
  onNome,
  onChange,
  onExcluir,
  onFechar,
}: {
  no: NoDoEditor;
  problema: string | null;
  ramosLigados: string[];
  deFollowup: boolean;
  onNome: (nome: string) => void;
  onChange: (c: Config) => void;
  onExcluir: () => void;
  onFechar: () => void;
}) {
  const id = identidadeDoPasso(no.type, no.config);
  const [nome, setNome] = useState(no.label);
  return (
    <Janela
      icone={id.icone}
      cor={id.grupo}
      titulo={id.titulo}
      descricao={passoPorId(id.id)?.descricao ?? "Passo da automação."}
      problema={problema}
      onFechar={onFechar}
      rodape={
        <Button type="button" variant="ghost" className="h-11 text-destructive" onClick={onExcluir}>
          <Trash size={16} aria-hidden className="mr-1" />
          Excluir
        </Button>
      }
    >
      <Formulario no={no} onChange={onChange} ramosLigados={ramosLigados} deFollowup={deFollowup} />
      <div className="space-y-2 border-t border-border pt-5">
        <Label htmlFor="nome-do-passo">Nome no diagrama</Label>
        <Input
          id="nome-do-passo"
          value={nome}
          maxLength={60}
          onChange={(e) => {
            setNome(e.target.value);
            onNome(e.target.value.trim() || id.titulo);
          }}
        />
      </div>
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
