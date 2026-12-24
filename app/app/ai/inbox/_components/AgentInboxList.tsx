"use client";

import { useMemo, useState } from "react";

import { ListaDeAlertas, useListaDeAlertas } from "@/components/alertas/ListaDeAlertas";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  useAgentInbox,
  useResolveAllInboxItems,
  useUpdateInboxItem,
} from "@/hooks/ai/useAgentInbox";
import { alertaDaCentral } from "@/lib/alertas/da-central";
import { Bell, Check } from "@/lib/ui/icons";
import { useT } from "@/hooks/i18n/useT";
import { ApiError } from "@/lib/api/types";

/**
 * A Central: a mesma linha de alerta do Início e do sino, com todos os avisos. Título e corpo de
 * cada aviso saem como foram gravados (são dados de gente); `alertaDaCentral` só traduz o que é
 * nosso.
 */
export function AgentInboxList({ canResolve }: { canResolve: boolean }) {
  const t = useT();
  const [tab, setTab] = useState<"open" | "resolved">("open");
  const { data: cachedData, error, isLoading, isError, refetch, isFetching } = useAgentInbox(tab);
  const acessoNegado = error instanceof ApiError && (error.status === 401 || error.status === 403);
  const data = acessoNegado ? undefined : cachedData;
  const alertas = useMemo(
    () => (data?.items ?? []).map((i) => alertaDaCentral(i, data?.empresa, t)),
    [data, t],
  );
  const lista = useListaDeAlertas(alertas, tab === "resolved");
  const resolvidos = new Set(
    (data?.items ?? []).filter((i) => i.status === "resolved").map((i) => i.id),
  );
  const update = useUpdateInboxItem();
  const resolveAll = useResolveAllInboxItems();

  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={tab} onValueChange={(v) => setTab(v as "open" | "resolved")}>
          <TabsList>
            <TabsTrigger value="open">
              {t("Abertos")}
              {data ? ` (${data.open_count})` : ""}
            </TabsTrigger>
            <TabsTrigger value="resolved">{t("Resolvidos")}</TabsTrigger>
          </TabsList>
        </Tabs>
        {canResolve && tab === "open" && data && data.items.length > 0 ? (
          <Button
            size="sm"
            variant="outline"
            disabled={resolveAll.isPending}
            onClick={() => resolveAll.mutate()}
          >
            <Check size={14} aria-hidden />
            {t("Marcar todos resolvidos")}
          </Button>
        ) : null}
      </div>

      {isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-4 text-sm"
        >
          <p className="min-w-0 flex-1">
            {t(
              acessoNegado
                ? "Seu acesso aos avisos não está disponível. Confira sua sessão e tente novamente."
                : data
                  ? "Não foi possível atualizar os avisos. A lista abaixo pode estar desatualizada."
                  : "Não foi possível carregar os avisos. Tente novamente.",
            )}
          </p>
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => void refetch()}>
            {t("Tentar novamente")}
          </Button>
        </div>
      ) : null}
      {update.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t("Não foi possível atualizar este aviso. Tente novamente.")}
        </p>
      ) : null}
      {/* O lote pode falhar depois de resolver PARTE dos avisos: a mensagem manda
          conferir a lista em vez de afirmar que nada mudou. Sem isto o clique em
          "Marcar todos resolvidos" não deixaria rastro nenhum quando errasse. */}
      {resolveAll.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {t("Não foi possível resolver todos os avisos. Confira a lista e tente novamente.")}
        </p>
      ) : null}

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError && !data ? null : !data || data.items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
          <Bell size={28} className="text-muted-foreground" aria-hidden />
          <p className="text-sm font-medium">
            {tab === "open" ? t("Nenhum aviso em aberto") : t("Nenhum aviso resolvido")}
          </p>
          <p className="text-sm text-muted-foreground">
            {tab === "open"
              ? t("Quando o assistente precisar de você, o aviso aparece aqui.")
              : t("Avisos que você marcar como resolvidos ficam aqui.")}
          </p>
        </div>
      ) : (
        <>
          {tab === "open" ? (
            <p className="-mb-1 text-sm text-muted-foreground">
              {t("Os mais graves primeiro; entre iguais, os mais recentes.")}
            </p>
          ) : null}
          <ListaDeAlertas
            lista={lista}
            testid="inbox-item"
            vazio={
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t("Você ocultou todos os alertas em aberto.")}
              </p>
            }
            // Resolvido não se oculta: a aba já é o histórico.
            acaoDoGrupo={tab === "resolved" ? () => null : undefined}
            acoes={
              canResolve
                ? (alerta) =>
                    resolvidos.has(alerta.id) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11 rounded-xl sm:h-9"
                        disabled={update.isPending}
                        onClick={() => update.mutate({ id: alerta.id, status: "open" })}
                      >
                        {t("Reabrir")}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11 rounded-xl sm:h-9"
                        disabled={update.isPending}
                        onClick={() => update.mutate({ id: alerta.id, status: "resolved" })}
                      >
                        <Check size={14} aria-hidden />
                        {t("Marcar resolvido")}
                      </Button>
                    )
                : undefined
            }
          />
        </>
      )}
    </div>
  );
}
