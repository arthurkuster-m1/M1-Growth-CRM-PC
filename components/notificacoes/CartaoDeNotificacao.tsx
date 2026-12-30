"use client";

import { partesDaNotificacao } from "@/lib/alertas/da-pessoa";
import type { AcaoDoAviso } from "@/lib/notifications/aviso-pessoal";
import type { NotifyCategory } from "@/lib/notifications/prefs";
import {
  ChatCircle,
  CheckSquare,
  Handshake,
  Phone,
  UserCircle,
  UserPlus,
  WarningCircle,
  X,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const VISUAL: Record<NotifyCategory, { icone: typeof X; cor: string }> = {
  lead_novo: { icone: UserPlus, cor: "bg-success-bg text-success-fg" },
  lead_atribuido: { icone: UserCircle, cor: "bg-success-bg text-success-fg" },
  mensagem: { icone: ChatCircle, cor: "bg-info-bg text-info-fg" },
  mencao: { icone: ChatCircle, cor: "bg-info-bg text-info-fg" },
  tarefa: { icone: CheckSquare, cor: "bg-info-bg text-info-fg" },
  crm: { icone: Handshake, cor: "bg-info-bg text-info-fg" },
  atendimento: { icone: WarningCircle, cor: "bg-warning-bg text-warning-fg" },
  ligacao: { icone: Phone, cor: "bg-success-bg text-success-fg" },
  sistema: { icone: WarningCircle, cor: "bg-warning-bg text-warning-fg" },
};

/**
 * O POP-UP DE UMA NOTIFICAÇÃO: o que aconteceu, de quem é, os detalhes e até dois botões. Tocar no
 * texto faz o mesmo que o primeiro botão.
 */
export function CartaoDeNotificacao({
  categoria,
  titulo,
  corpo,
  acoes,
  aoAbrir,
  aoFechar,
}: {
  categoria: NotifyCategory;
  titulo: string;
  corpo: string;
  acoes: AcaoDoAviso[];
  aoAbrir: (href: string) => void;
  aoFechar: () => void;
}) {
  const { icone: Icone, cor } = VISUAL[categoria];
  const partes = partesDaNotificacao({ categoria, titulo });
  const [primeira] = acoes;
  const texto = (
    <>
      <span className="block truncate text-xs font-medium text-muted-foreground">
        {partes.rotulo}
      </span>
      <span className="line-clamp-2 text-base leading-snug font-semibold text-foreground">
        {partes.titulo}
      </span>
      {corpo ? (
        <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{corpo}</span>
      ) : null}
    </>
  );
  return (
    <div className="relative grid w-full gap-3 rounded-2xl border bg-card p-4 font-sans shadow-xl sm:w-96">
      <div className="flex items-start gap-3 pr-8">
        <span
          aria-hidden
          className={cn("grid size-11 shrink-0 place-items-center rounded-full", cor)}
        >
          <Icone size={22} weight="fill" />
        </span>
        {primeira ? (
          <button
            type="button"
            onClick={() => aoAbrir(primeira.href)}
            className="min-w-0 flex-1 text-left"
          >
            {texto}
          </button>
        ) : (
          <div className="min-w-0 flex-1">{texto}</div>
        )}
      </div>
      <button
        type="button"
        aria-label="Fechar notificação"
        onClick={aoFechar}
        className="absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground sm:size-9"
      >
        <X size={16} aria-hidden />
      </button>
      {acoes.length > 0 ? (
        <div className="flex gap-2">
          {acoes.map((a, i) => (
            <button
              key={a.href}
              type="button"
              onClick={() => aoAbrir(a.href)}
              className={cn(
                "min-h-11 min-w-0 flex-1 truncate rounded-full px-4 text-sm font-semibold transition-colors sm:min-h-10",
                i === 0
                  ? "bg-primary text-primary-foreground hover:bg-primary/90"
                  : "border bg-card hover:bg-secondary",
              )}
            >
              {a.rotulo}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
