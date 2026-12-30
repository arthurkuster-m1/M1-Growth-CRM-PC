"use client";

import { useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/i18n/useT";
import { andarNaLista, focarOpcaoAtual } from "@/lib/motor/teclado-da-lista";
import { Check, UserPlus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export interface MembroDoMotor {
  id: string;
  nome: string;
}

interface Props {
  membros: readonly MembroDoMotor[];
  valorId: string | null;
  aoEscolher: (id: string | null) => void;
  podeEditar: boolean;
  rotulo: string;
  /** Só a bolinha com a inicial (o nome fica na dica), para caber numa linha. */
  compacto?: boolean;
}

const inicialDe = (nome: string) => [...nome.trim()][0]?.toUpperCase() ?? "?";

function Avatar({ nome }: { nome: string }) {
  return (
    <span
      aria-hidden
      className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[10px] font-bold text-primary"
    >
      {inicialDe(nome)}
    </span>
  );
}

/** A coluna "Pessoa" do Notion: avatar + nome; clicar abre a lista da equipe. */
export function CelulaDePessoa({
  membros,
  valorId,
  aoEscolher,
  podeEditar,
  rotulo,
  compacto = false,
}: Props) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const atual = valorId ? membros.find((m) => m.id === valorId) : undefined;

  const escolher = (id: string | null) => {
    aoEscolher(id);
    setAberto(false);
  };

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={!podeEditar}
          aria-label={rotulo}
          title={compacto ? (valorId ? (atual?.nome ?? t("Ex-membro")) : rotulo) : undefined}
          className={cn(
            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
            compacto && "justify-center",
            podeEditar && "hover:bg-secondary",
          )}
        >
          {compacto ? (
            valorId ? (
              <span className="grid size-7 place-items-center rounded-full bg-accent-soft text-xs font-bold text-primary">
                {inicialDe(atual?.nome ?? "?")}
              </span>
            ) : (
              <span className="grid size-7 place-items-center rounded-full border border-dashed border-border-strong text-muted-foreground">
                <UserPlus size={14} aria-hidden />
              </span>
            )
          ) : valorId ? (
            <>
              <Avatar nome={atual?.nome ?? "?"} />
              <span className="truncate">{atual?.nome ?? t("Ex-membro")}</span>
            </>
          ) : (
            <span className="text-text-subtle">{t("Ninguém")}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-64 p-1.5"
        onOpenAutoFocus={focarOpcaoAtual}
        onKeyDown={(e) => andarNaLista(e, () => setAberto(false))}
      >
        <div className="max-h-72 space-y-0.5 overflow-y-auto">
          <button
            type="button"
            data-atual={!valorId}
            onClick={() => escolher(null)}
            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none! focus-visible:ring-inset"
          >
            {t("Ninguém")}
            {!valorId ? <Check size={14} className="text-primary" aria-hidden /> : null}
          </button>
          {membros.map((m) => (
            <button
              key={m.id}
              type="button"
              data-atual={m.id === valorId}
              onClick={() => escolher(m.id)}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary focus-visible:bg-secondary focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none! focus-visible:ring-inset"
            >
              <span className="flex min-w-0 items-center gap-2">
                <Avatar nome={m.nome} />
                <span className="truncate">{m.nome}</span>
              </span>
              {m.id === valorId ? <Check size={14} className="text-primary" aria-hidden /> : null}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
