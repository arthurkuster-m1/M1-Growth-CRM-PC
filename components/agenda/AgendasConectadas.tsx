"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { apiClient } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { showApiError } from "@/components/feedback/ApiErrorToast";
export interface CalendarCatalog {
  connections: Array<{
    id: string;
    account_email: string;
    status: string;
    last_sync_error: string | null;
    calendar_selection_revision: string;
  }>;
  calendars: Array<{
    id: string;
    connection_id: string;
    name: string;
    is_destination: boolean;
    counts_for_conflicts: boolean;
    can_read: boolean;
    can_write: boolean;
    available: boolean;
    access_role: string | null;
    allowed_conference_types?: string[] | null;
    last_sync_at: string | null;
    sync_error: string | null;
    reading: boolean;
    sync_coverage: { window_start: string; window_end: string } | null;
  }>;
}
export function AgendasConectadas() {
  const t = useT();
  const locale = useTagDeIdioma();
  const query = useQuery({
    queryKey: ["agenda", "calendarios"],
    queryFn: async () =>
      (await apiClient.get<{ data: CalendarCatalog }>("/api/v1/agenda/google/calendarios")).data,
  });
  const [draft, setDraft] = useState<{
    sources: string[];
    destination: string;
    revisions: Array<{ connection_id: string; revision: string }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const data = query.data;
  const sources =
    draft?.sources ?? data?.calendars.filter((c) => c.counts_for_conflicts).map((c) => c.id) ?? [];
  const destination =
    draft?.destination ??
    (data?.calendars.filter((c) => c.is_destination).length === 1
      ? data.calendars.find((c) => c.is_destination)?.id
      : "") ??
    "";
  const start = () =>
    draft ?? {
      sources,
      destination,
      revisions:
        data?.connections.map((c) => ({
          connection_id: c.id,
          revision: c.calendar_selection_revision,
        })) ?? [],
    };
  async function execute(action: () => Promise<unknown>) {
    setBusy(true);
    try {
      await action();
      setDraft(null);
      await query.refetch();
    } catch (e) {
      showApiError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="grid gap-3" aria-label={t("Suas agendas Google")}>
      <p className="text-sm text-muted-foreground">
        Marque as agendas que ocupam o seu horário e escolha em qual delas entram os novos.
      </p>
      {query.isLoading && <p>{t("Carregando agendas…")}</p>}
      {query.isError && (
        <div role="alert">
          <p>{t("Não foi possível carregar suas agendas.")}</p>
          <Button onClick={() => void query.refetch()} variant="outline">
            {t("Tentar novamente")}
          </Button>
        </div>
      )}
      {data?.connections.length === 0 && (
        <Button asChild className="w-fit rounded-full">
          <Link href="/app/agenda">{t("Conecte sua conta pela Agenda")}</Link>
        </Button>
      )}
      {data?.connections.map((connection) => (
        <div key={connection.id} className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium break-all">{connection.account_email}</p>
            <Button
              variant="outline"
              className="h-11 rounded-full"
              onClick={() =>
                void execute(() =>
                  apiClient.post("/api/v1/agenda/google/calendarios/atualizar", {
                    connection_id: connection.id,
                  }),
                )
              }
              disabled={busy}
            >
              Atualizar
            </Button>
          </div>
          {connection.last_sync_error && (
            <p role="alert" className="text-sm text-destructive">
              {connection.last_sync_error}
            </p>
          )}
          {data.calendars
            .filter((c) => c.connection_id === connection.id)
            .map((calendar) => (
              <div key={calendar.id} className="grid gap-1 rounded-2xl border border-border p-3">
                <p className="text-base font-medium break-words">{calendar.name}</p>
                {calendar.allowed_conference_types?.includes("hangoutsMeet") === false ? (
                  <p className="text-sm text-muted-foreground">
                    Esta agenda não permite criar links do Google Meet.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-x-5 text-sm">
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      className="size-5 accent-primary"
                      checked={sources.includes(calendar.id)}
                      disabled={busy || (!calendar.can_read && !sources.includes(calendar.id))}
                      onChange={(e) =>
                        setDraft({
                          ...start(),
                          sources: e.target.checked
                            ? [...sources, calendar.id]
                            : sources.filter((id) => id !== calendar.id),
                        })
                      }
                    />
                    Ocupa meu horário
                  </label>
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="radio"
                      className="size-5 accent-primary"
                      name="calendar-destination"
                      checked={destination === calendar.id}
                      disabled={busy || !calendar.can_write}
                      onChange={() => setDraft({ ...start(), destination: calendar.id })}
                    />
                    Recebe os novos
                  </label>
                </div>
                {!calendar.can_write && (
                  <p className="text-sm text-muted-foreground">
                    {t(
                      calendar.can_read
                        ? "Leitura permitida. Esta agenda não está disponível para publicação."
                        : "Esta permissão não oferece a leitura de eventos necessária. Revise o acesso no Google.",
                    )}
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  {calendar.last_sync_at
                    ? `${t("Última sincronização")}: ${new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(calendar.last_sync_at))}`
                    : t("Ainda não sincronizada")}
                </p>
                {calendar.reading && (
                  <p className="text-sm">
                    {t("Leitura em andamento; a cobertura será confirmada ao terminar.")}
                  </p>
                )}
                {calendar.sync_error && (
                  <p role="alert" className="text-sm text-destructive">
                    {calendar.sync_error}
                  </p>
                )}
              </div>
            ))}
        </div>
      ))}
      {!!data?.connections.length && (
        <div className="flex flex-wrap gap-2">
          <Button
            className="h-11 rounded-full px-6"
            onClick={() =>
              void execute(() => apiClient.patch("/api/v1/agenda/google/calendarios", start()))
            }
            disabled={busy || !draft || !destination}
          >
            {t("Salvar agendas")}
          </Button>
          {draft && (
            <Button
              variant="ghost"
              className="h-11 rounded-full"
              onClick={() => {
                setDraft(null);
                void query.refetch();
              }}
              disabled={busy}
            >
              {t("Descartar alterações")}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
