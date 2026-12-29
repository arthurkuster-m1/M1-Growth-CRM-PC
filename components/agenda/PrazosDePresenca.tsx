"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiClient } from "@/lib/api/client";
import { CAMPO } from "@/components/agenda/essencial/dados";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { showApiError } from "@/components/feedback/ApiErrorToast";
type Config = {
  confirmation_delay_minutes: number;
  unknown_protection_minutes: number;
  pending_expires_after_minutes: number;
};
export function PrazosDePresenca({ podeEditar }: { podeEditar: boolean }) {
  const t = useT();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Config | null>(null);
  const query = useQuery({
    queryKey: ["agenda", "configuracao"],
    queryFn: async () =>
      (await apiClient.get<{ data: Config }>("/api/v1/agenda/configuracao")).data,
  });
  const mutation = useMutation({
    mutationFn: (value: Config) => apiClient.patch("/api/v1/agenda/configuracao", value),
    onSuccess: () => {
      setDraft(null);
      void qc.invalidateQueries({ queryKey: ["agenda", "configuracao"] });
    },
    onError: showApiError,
  });
  const value = draft ?? query.data;
  return (
    <section className="grid gap-4">
      <p className="text-sm text-muted-foreground">
        Quando o horário termina, a equipe recebe um aviso para dizer se o cliente veio.
      </p>
      {query.isError ? (
        <Button variant="outline" onClick={() => void query.refetch()}>
          {t("Tentar novamente")}
        </Button>
      ) : value ? (
        <>
          <div className="grid gap-1">
            <label className="grid gap-1.5 text-sm font-medium">
              Avisar quantos minutos depois do fim
              <input
                aria-label={t("Pedir confirmação após o fim (minutos)")}
                className={CAMPO}
                type="number"
                min={1}
                max={10080}
                disabled={!podeEditar}
                value={value.confirmation_delay_minutes}
                onChange={(e) =>
                  setDraft({ ...value, confirmation_delay_minutes: Number(e.target.value) })
                }
              />
            </label>
          </div>
          <div className="grid gap-1">
            <label className="grid gap-1.5 text-sm font-medium">
              Segurar as mensagens automáticas por quantos minutos
              <input
                aria-label={t("Proteger de cobranças por silêncio após o fim (minutos)")}
                className={CAMPO}
                type="number"
                min={1}
                max={10080}
                disabled={!podeEditar}
                value={value.unknown_protection_minutes}
                onChange={(e) =>
                  setDraft({ ...value, unknown_protection_minutes: Number(e.target.value) })
                }
              />
            </label>
            <p className="text-sm text-muted-foreground">
              Enquanto ninguém responde, o cliente não recebe cobrança automática. 1440 = 24 horas.
            </p>
          </div>
          {podeEditar ? (
            <Button
              className="h-11 w-fit rounded-full px-6"
              disabled={!draft || mutation.isPending}
              onClick={() => mutation.mutate(value)}
            >
              {t("Salvar prazos")}
            </Button>
          ) : null}
          {mutation.isSuccess && !draft ? <p role="status">{t("Prazos salvos.")}</p> : null}
        </>
      ) : (
        <p>{t("Carregando…")}</p>
      )}
    </section>
  );
}
