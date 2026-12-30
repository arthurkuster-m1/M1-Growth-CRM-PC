"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import {
  FiltroDePeriodoDaCampanha,
  usePeriodoDaCampanha,
} from "@/components/marketing/campanhas/FiltroDePeriodoDaCampanha";
import { SecaoDeDetalhe } from "@/components/marketing/campanhas/visual/Pecas";
import { Switch } from "@/components/ui/switch";
import { ROTULO_DA_SITUACAO } from "@/lib/agenda/tipos";
import { apiClient } from "@/lib/api/client";
import type { AgendamentosNaTela } from "@/lib/marketing/agendamentos-da-campanha";
import { CalendarBlank } from "@/lib/ui/icons";

const POR_VEZ = 10;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * OS AGENDAMENTOS DA CAMPANHA: quantos ela gerou, quem marcou e quais tipos de agendamento (a reunião
 * de prospecção, o evento) são dela. Ligar um tipo grava na hora.
 */
export function AgendamentosDaCampanha({
  campanhaId,
  podeEditar,
  periodoPadrao,
}: {
  campanhaId: string;
  podeEditar: boolean;
  periodoPadrao: { de: string; ate: string };
}) {
  const qc = useQueryClient();
  const periodo = usePeriodoDaCampanha(periodoPadrao);
  const [salvando, setSalvando] = useState(false);
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const url = `/api/v1/demand-campaigns/${campanhaId}/agendamentos`;
  const { data, isError, refetch } = useQuery({
    queryKey: ["demand-campaigns", campanhaId, "agendamentos", periodo.janela],
    queryFn: async () =>
      (
        await apiClient.get<{ data: AgendamentosNaTela }>(
          `${url}?${new URLSearchParams(periodo.janela)}`,
        )
      ).data,
    placeholderData: (antes) => antes,
  });

  async function ligar(tipoId: string, ligado: boolean) {
    setSalvando(true);
    try {
      await apiClient.put(url, { tipo_id: tipoId, ligado });
    } catch (e) {
      showApiError(e);
    } finally {
      await qc.invalidateQueries({ queryKey: ["demand-campaigns"] });
      void qc.invalidateQueries({ queryKey: ["agenda"] });
      setSalvando(false);
    }
  }

  const n = data?.numeros;
  const ligados = data?.tipos.filter((t) => t.ligado) ?? [];
  const quando = new Intl.DateTimeFormat("pt-BR", {
    timeZone: data?.fuso ?? "America/Sao_Paulo",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <SecaoDeDetalhe
      titulo="Agendamentos"
      icone={CalendarBlank}
      tom="emerald"
      lembrar={false}
      abertaPorPadrao
      estado={
        n
          ? {
              texto: plural(n.agendamentos, "agendamento", "agendamentos"),
              ligado: n.agendamentos > 0,
            }
          : undefined
      }
    >
      {isError && !data ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-error-fg">
          Não consegui carregar os agendamentos.
          <button
            type="button"
            onClick={() => void refetch()}
            className="min-h-11 rounded-xl border px-4 font-medium text-foreground hover:bg-secondary"
          >
            Tentar de novo
          </button>
        </div>
      ) : !data || !n ? (
        <div className="h-24 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <FiltroDePeriodoDaCampanha periodo={periodo} />
            <span className="text-sm text-muted-foreground">
              Conta o dia em que a pessoa marcou.
            </span>
          </div>
          <dl
            data-testid="numeros-dos-agendamentos"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
          >
            {(
              [
                ["Agendamentos", n.agendamentos],
                ["Pessoas", n.pessoas],
                ["Vão acontecer", n.por_vir],
                ["Realizados", n.realizados],
                ["Faltaram", n.faltas],
                ["Cancelados", n.cancelados],
              ] as const
            ).map(([rotulo, valor]) => (
              <div key={rotulo} className="rounded-xl bg-secondary/50 p-3">
                <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                <dd className="text-xl font-semibold tabular-nums">{valor}</dd>
              </div>
            ))}
          </dl>

          {data.agendamentos.length > 0 ? (
            <div className="grid gap-2">
              <h3 className="text-sm font-semibold">Quem agendou</h3>
              <ul className="divide-y rounded-xl border">
                {data.agendamentos.slice(0, mostrar).map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0 flex-1 basis-40">
                      {a.lead_id ? (
                        <Link
                          href={`/app/leads/${a.lead_id}`}
                          className="font-medium hover:underline"
                        >
                          {a.nome}
                        </Link>
                      ) : (
                        <span className="font-medium">{a.nome}</span>
                      )}
                      {a.tipo ? (
                        <span className="block text-muted-foreground">{a.tipo}</span>
                      ) : null}
                    </span>
                    <span className="tabular-nums">{quando.format(new Date(a.comeca_em))}</span>
                    <span className="rounded-full bg-secondary px-2.5 py-1">
                      {ROTULO_DA_SITUACAO[a.situacao]}
                    </span>
                  </li>
                ))}
              </ul>
              {data.agendamentos.length > mostrar ? (
                <button
                  type="button"
                  onClick={() => setMostrar((m) => m + 30)}
                  className="min-h-11 w-fit rounded-xl border px-4 text-sm font-medium hover:bg-secondary"
                >
                  Ver mais
                </button>
              ) : null}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
              Ninguém agendou neste período.
            </p>
          )}

          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">Tipos de agendamento desta campanha</h3>
            {!data.disponivel ? (
              <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
                Falta atualizar o banco de dados para ligar tipos à campanha (migration 0753).
              </p>
            ) : podeEditar ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Tudo que for marcado num tipo ligado conta aqui. Ao agendar com um lead desta
                  campanha, ele já vem escolhido.
                </p>
                {data.tipos.length === 0 ? (
                  <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
                    Nenhum tipo de agendamento ainda. Crie em Agenda › Configurar.
                  </p>
                ) : (
                  <ul className="divide-y rounded-xl border">
                    {data.tipos.map((t) => (
                      <li key={t.id}>
                        <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                          <span className="min-w-0 flex-1">
                            <span className="block font-medium">{t.nome}</span>
                            {t.evento ? (
                              <span className="block text-muted-foreground">
                                Evento: {t.evento}
                              </span>
                            ) : null}
                            {t.outra_campanha ? (
                              <span className="block text-muted-foreground">
                                Hoje é da campanha {t.outra_campanha}. Ligar aqui traz para esta.
                              </span>
                            ) : null}
                          </span>
                          {t.agendamentos > 0 ? (
                            <span className="shrink-0 text-muted-foreground tabular-nums">
                              {plural(t.agendamentos, "agendamento", "agendamentos")}
                            </span>
                          ) : null}
                          <Switch
                            checked={t.ligado}
                            disabled={salvando}
                            onCheckedChange={(v) => void ligar(t.id, v)}
                            aria-label={`${t.nome}: contar nesta campanha`}
                          />
                        </label>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {ligados.length > 0 ? ligados.map((t) => t.nome).join(", ") : "Nenhum ligado."}
              </p>
            )}
          </div>
        </>
      )}
    </SecaoDeDetalhe>
  );
}
