"use client";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";

import { BOTAO_DA_LINHA } from "@/components/alertas/LinhaDeAlerta";
import { ListaDeAlertas, useListaDeAlertas } from "@/components/alertas/ListaDeAlertas";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useAgentInbox } from "@/hooks/ai/useAgentInbox";
import { useT } from "@/hooks/i18n/useT";
import {
  useMarcarNotificacoesLidas,
  useNotificacoesDaPessoa,
  type NotificacaoDaPessoa,
} from "@/hooks/notifications/useNotificacoesDaPessoa";
import { useSonsDaCentral } from "@/hooks/notifications/useSonsDaCentral";
import type { GrupoDeAlertas } from "@/lib/alertas/alertas";
import { alertaDaCentral } from "@/lib/alertas/da-central";
import { alertaDaPessoa } from "@/lib/alertas/da-pessoa";
import { destinosDaInterface } from "@/lib/navigation/interface";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Bell, Check, Checks } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * O SINO do topo, com duas abas:
 *
 *   - **Para você** — as notificações da própria pessoa (`notificacoes`, migration 0697): as mesmas
 *     que chegaram no canto da tela e no celular, com os mesmos botões. Lidas e não lidas.
 *   - **Central** — os avisos operacionais da empresa (`agent_inbox_items`), para quem tem acesso.
 *
 * As duas usam a linha de alerta do app (`components/alertas`): "quem | o que aconteceu", com a
 * setinha que abre o contexto. O número vermelho soma o que ainda pede atenção nas duas: notificações não lidas + avisos
 * abertos da Central.
 */
export function AlertsBell() {
  const { user, activeOrg } = useAuth();
  const temCentral = destinosDaInterface(
    activeOrg?.interface_settings,
    user.is_platform_admin && !user.support,
    activeOrg?.role ?? null,
  ).some((d) => d.href === "/app/ai/inbox");
  return <SinoVisivel temCentral={temCentral} />;
}

type Aba = "para_voce" | "central";

/** Quantos avisos da Central o sino mostra antes de mandar para a página. */
const PREVIA_DA_CENTRAL = 5;

function SinoVisivel({ temCentral }: { temCentral: boolean }) {
  const t = useT();
  const { activeOrg } = useAuth();
  const pessoais = useNotificacoesDaPessoa();
  const central = useAgentInbox("open");
  // O som da organização para a etapa que avisa e o pedido de pessoa.
  useSonsDaCentral(temCentral ? central.data?.items : undefined);
  const marcar = useMarcarNotificacoesLidas();

  const naoLidas = pessoais.data?.nao_lidas ?? 0;
  const daCentral = useMemo(
    () => (central.data?.items ?? []).map((i) => alertaDaCentral(i, central.data?.empresa, t)),
    [central.data, t],
  );
  const listaDaCentral = useListaDeAlertas(daCentral);
  // O que a pessoa ocultou neste aparelho não conta no número dela.
  const abertosNaCentral = temCentral
    ? Math.max(0, (central.data?.open_count ?? 0) - listaDaCentral.totalEscondidos)
    : 0;
  const total = naoLidas + abertosNaCentral;

  // Abre onde há o que ver: as suas primeiro; sem nenhuma nova, a Central se tiver aviso.
  const abaInicial: Aba = naoLidas === 0 && abertosNaCentral > 0 ? "central" : "para_voce";
  const [escolhida, setEscolhida] = useState<Aba | null>(null);
  const aba: Aba = temCentral ? (escolhida ?? abaInicial) : "para_voce";

  const [aberto, setAberto] = useState(false);
  const mudar = (novo: boolean) => {
    setAberto(novo);
    if (!novo) setEscolhida(null);
  };
  const fechar = () => mudar(false);

  return (
    <Popover open={aberto} onOpenChange={mudar}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={
            total > 0 ? `${t("Notificações")} — ${total} ${t("novas")}` : t("Notificações")
          }
          data-testid="alerts-bell"
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:h-9 lg:w-9"
        >
          <Bell size={18} aria-hidden />
          {total > 0 ? (
            <span
              data-testid="alerts-bell-count"
              className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-destructive-foreground lg:-top-0.5 lg:-right-0.5"
            >
              {total > 99 ? "99+" : total}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[26rem] max-w-[calc(100vw-2rem)] p-0">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t("Notificações")}</p>
            {activeOrg?.name ? (
              <p className="truncate text-xs text-muted-foreground">
                {t("Empresa")}: {activeOrg.name}
              </p>
            ) : null}
          </div>
          {aba === "para_voce" && naoLidas > 0 ? (
            <button
              type="button"
              onClick={() => marcar.mutate({ todas: true })}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Checks size={14} aria-hidden />
              {t("Marcar todas como lidas")}
            </button>
          ) : null}
        </div>

        {temCentral ? (
          <div role="tablist" className="flex gap-1 border-b px-3 py-2">
            <BotaoDeAba
              ativa={aba === "para_voce"}
              onClick={() => setEscolhida("para_voce")}
              contagem={naoLidas}
            >
              {t("Para você")}
            </BotaoDeAba>
            <BotaoDeAba
              ativa={aba === "central"}
              onClick={() => setEscolhida("central")}
              contagem={abertosNaCentral}
            >
              {t("Central")}
            </BotaoDeAba>
          </div>
        ) : null}

        {aba === "para_voce" ? (
          <ParaVoce
            itens={pessoais.data?.itens ?? []}
            aoLer={(ids) => marcar.mutate({ ids })}
            aoAbrir={fechar}
          />
        ) : (
          <Central lista={listaDaCentral} total={abertosNaCentral} aoAbrir={fechar} />
        )}
      </PopoverContent>
    </Popover>
  );
}

function BotaoDeAba({
  ativa,
  onClick,
  contagem,
  children,
}: {
  ativa: boolean;
  onClick: () => void;
  contagem: number;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={ativa}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors",
        ativa ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {children}
      {contagem > 0 ? (
        <span
          className={cn(
            "rounded-full px-1.5 text-[10px] leading-4",
            ativa ? "bg-primary-foreground/20" : "bg-muted-foreground/15",
          )}
        >
          {contagem > 99 ? "99+" : contagem}
        </span>
      ) : null}
    </button>
  );
}

function ParaVoce({
  itens,
  aoLer,
  aoAbrir,
}: {
  itens: NotificacaoDaPessoa[];
  aoLer: (ids: string[]) => void;
  aoAbrir: () => void;
}) {
  const t = useT();
  const alertas = useMemo(() => itens.map(alertaDaPessoa), [itens]);
  const lista = useListaDeAlertas(alertas);
  const lerGrupo = (g: GrupoDeAlertas) => {
    const novas = g.itens.filter((a) => !itens.find((n) => n.id === a.id)?.lida_em);
    if (novas.length > 0) aoLer(novas.map((a) => a.id));
  };
  return (
    <div className="max-h-[min(30rem,65dvh)] overflow-y-auto p-2" data-testid="sino-para-voce">
      <ListaDeAlertas
        lista={lista}
        vazio={
          <p className="px-1 py-6 text-center text-sm text-muted-foreground">
            {t("Nenhuma notificação para você por enquanto.")}
          </p>
        }
        aoAbrir={(g) => {
          lerGrupo(g);
          aoAbrir();
        }}
        acaoDoGrupo={(g) =>
          g.tom === "neutra" ? null : (
            <button
              type="button"
              onClick={() => lerGrupo(g)}
              aria-label={`${t("Marcar como lida")}: ${g.titulo}`}
              title={t("Marcar como lida")}
              className={BOTAO_DA_LINHA}
            >
              <Check size={16} weight="bold" aria-hidden />
            </button>
          )
        }
      />
    </div>
  );
}

function Central({
  lista,
  total,
  aoAbrir,
}: {
  lista: ReturnType<typeof useListaDeAlertas>;
  total: number;
  aoAbrir: () => void;
}) {
  const t = useT();
  return (
    <>
      <div className="max-h-[min(26rem,60dvh)] overflow-y-auto p-2">
        <ListaDeAlertas
          lista={lista}
          maximo={PREVIA_DA_CENTRAL}
          aoAbrir={aoAbrir}
          vazio={
            <p className="px-1 py-4 text-sm text-muted-foreground">
              {t("Nenhum aviso em aberto.")}
            </p>
          }
        />
      </div>
      <div className="border-t px-3 py-2">
        <Link
          href="/app/ai/inbox"
          onClick={aoAbrir}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline sm:min-h-8"
        >
          {lista.visiveis.length > PREVIA_DA_CENTRAL
            ? `${t("Ver os")} ${total} ${t("avisos na Central")}`
            : t("Abrir a Central de avisos")}
        </Link>
      </div>
    </>
  );
}
