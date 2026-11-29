"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { useT } from "@/hooks/i18n/useT";
import { useDiagnosticoDoGuia } from "@/hooks/guia/useDiagnosticoDoGuia";
import { useMarcarItemDaTrilha, useTrilhaDoGuia } from "@/hooks/guia/useTrilhaDoGuia";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/types";
import { abaDoGuia, type AbaDoGuia } from "@/lib/guia/retorno";
import { travaAtiva } from "@/lib/guia/trava";
import { FASES } from "@/lib/guia/tipos";

import { CronogramaDoGuia } from "./_cronograma";
import { DossieEIa } from "./_dossie";
import { EstudosDoGuia } from "./_estudos";
import { IdeiasDoGuia } from "./_ideias";
import { PlanoDoGuia } from "./_plano";
import { FormularioDoPerfil } from "./_perfil";
import { PassoDoGuia } from "./_passo";
import { rotuloDaFase } from "./_rotulos";
import { VisaoDoGuia } from "./_visao";
import { Fase0DoGuia } from "./_fase0";

/**
 * A tela do Guia: pede o perfil na primeira vez, mostra a prontidão, os próximos passos e o mapa
 * completo, e deixa dispensar, marcar como feito e criar tarefa em cada passo.
 */
export function GuiaTela() {
  const t = useT();
  const q = useDiagnosticoDoGuia();
  const trilha = useTrilhaDoGuia();
  const marcarItem = useMarcarItemDaTrilha();
  const [verTodos, setVerTodos] = useState(false);
  const [editandoPerfil, setEditandoPerfil] = useState(false);
  // Quem volta de uma tela de configuração (`?aba=plano`) cai na aba de onde saiu.
  const parametros = useSearchParams();
  // A aba é a que a pessoa clicou; antes disso, a do endereço (`?aba=plano`); sem nenhuma, o Guia, ou as
  // perguntas iniciais quando a trava da Fase 0 está ligada.
  const [escolhida, setAba] = useState<AbaDoGuia | null>(null);
  const abaPedida = parametros.get("aba");
  const travada = travaAtiva(trilha.data);
  const aba: AbaDoGuia =
    escolhida ?? (abaPedida ? abaDoGuia(abaPedida) : travada ? "fase0" : "guia");
  const passosFeitos = useMemo<ReadonlySet<string>>(
    () =>
      new Set(
        (q.data?.diagnostico.passos ?? []).filter((p) => p.estado === "feito").map((p) => p.id),
      ),
    [q.data],
  );

  if (q.isLoading)
    return <div className="h-40 animate-pulse rounded-3xl bg-secondary" aria-busy="true" />;

  if (q.isError || !q.data) {
    const semMigration = q.error instanceof ApiError && q.error.code === "guia_sem_migration";
    return (
      <p
        role="alert"
        className="rounded-xl border border-warning/30 bg-warning-bg px-4 py-3 text-sm text-warning-fg"
      >
        {semMigration
          ? t("O banco ainda não recebeu a atualização do Guia. Peça para aplicá-la na VPS.")
          : t("Não foi possível montar o diagnóstico agora.")}
      </p>
    );
  }

  const { perfil, diagnostico: d, plano, planoDisponivel } = q.data;
  const idsNoPlano = new Set(plano.map((v) => v.item.passoId));
  return (
    <div className="flex flex-col gap-5">
      <div
        role="tablist"
        aria-label={t("Seções do Guia")}
        className="-mx-3 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-3 pb-1 text-base sm:mx-0 sm:flex-wrap sm:overflow-visible sm:rounded-xl sm:bg-secondary sm:p-1 sm:px-1 [&::-webkit-scrollbar]:hidden"
      >
        {(
          [
            ["fase0", t("Perguntas iniciais")],
            ["guia", t("Guia")],
            ["visao", t("Visão geral")],
            ["cronograma", t("Cronograma")],
            ["plano", t("Plano")],
            ["ideias", t("Ideias")],
            ["estudos", t("Estudos")],
            ["dossie", t("Dossiê e IA")],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={`min-h-11 shrink-0 rounded-full border px-4 py-2 font-medium whitespace-nowrap transition-colors sm:flex-1 sm:rounded-lg sm:border-0 ${aba === id ? "border-primary bg-accent-soft text-primary sm:bg-card sm:text-foreground sm:shadow-sm" : "bg-card text-muted-foreground sm:bg-transparent"}`}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {aba === "fase0" ? <Fase0DoGuia /> : null}
      {aba === "visao" ? (
        <VisaoDoGuia
          passosFeitos={passosFeitos}
          perfil={perfil}
          trilha={trilha.data ?? null}
          onMarcar={(itemId, feito) =>
            marcarItem.mutate(
              { itemId, feito },
              {
                onSuccess: () =>
                  registrarDesfazer({
                    rotulo: "Marcação da trilha",
                    desfazer: () => marcarItem.mutateAsync({ itemId, feito: !feito }),
                  }),
                onError: () =>
                  toast.error(t("Não foi possível salvar a marcação."), {
                    action: { label: t("Desfazer"), onClick: () => void desfazerUltimo() },
                  }),
              },
            )
          }
        />
      ) : null}
      {aba === "cronograma" ? (
        <CronogramaDoGuia
          passosFeitos={passosFeitos}
          perfil={perfil}
          trilha={trilha.data ?? null}
        />
      ) : null}
      {aba === "estudos" ? <EstudosDoGuia /> : null}
      {aba === "dossie" ? <DossieEIa /> : null}
      {aba === "plano" ? <PlanoDoGuia resposta={q.data} /> : null}
      {aba === "ideias" ? <IdeiasDoGuia temPerfil={!!perfil} /> : null}
      {aba === "guia" ? (
        <>
          <section
            aria-label={t("Perfil do cliente")}
            className="grid gap-3 rounded-2xl border bg-card p-4"
            data-testid="guia-perfil"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">{t("Perfil do negócio")}</h2>
              {perfil ? (
                <button
                  type="button"
                  className="text-xs font-medium text-primary hover:underline"
                  onClick={() => setEditandoPerfil((v) => !v)}
                >
                  {editandoPerfil ? t("Fechar") : t("Editar")}
                </button>
              ) : null}
            </div>
            {!perfil ? (
              <p className="text-sm text-muted-foreground">
                {t(
                  "Conte como é o negócio: com isso o Guia sabe o que é essencial para este cliente.",
                )}
              </p>
            ) : null}
            {!perfil || editandoPerfil ? <FormularioDoPerfil perfil={perfil} /> : null}
          </section>

          {perfil ? (
            <section
              aria-label={t("Prontidão")}
              className="grid gap-3 rounded-2xl border bg-card p-4"
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-semibold">{t("Prontidão do marketing")}</h2>
                <span className="text-2xl font-semibold">
                  {d.prontidao.geral === null ? "—" : `${d.prontidao.geral}%`}
                </span>
              </div>
              <ul className="grid gap-2 sm:grid-cols-2">
                {FASES.filter((f) => d.prontidao.porFase[f].pct !== null).map((f) => {
                  const fase = d.prontidao.porFase[f];
                  return (
                    <li key={f} className="grid gap-1">
                      <div className="flex justify-between text-xs">
                        <span>{rotuloDaFase(t, f)}</span>
                        <span className="text-muted-foreground">
                          {fase.feitos}/{fase.total} · {fase.pct}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${fase.pct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {d.naoVerificados.length > 0 ? (
            <p className="rounded-xl bg-secondary px-4 py-3 text-xs text-muted-foreground">
              {t("Não consegui verificar")} {d.naoVerificados.length}{" "}
              {d.naoVerificados.length === 1 ? t("passo") : t("passos")}:{" "}
              {d.naoVerificados.join(", ")}.
            </p>
          ) : null}

          <section aria-label={t("Próximos passos")} className="grid gap-3">
            <h2 className="text-base font-semibold">{t("Próximos passos")}</h2>
            {d.proximos.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("Nada pendente agora.")}</p>
            ) : (
              <ul className="grid gap-2">
                {d.proximos.map((p) => (
                  <PassoDoGuia
                    key={p.id}
                    p={p}
                    destaque
                    noPlano={idsNoPlano.has(p.id)}
                    planoDisponivel={planoDisponivel}
                  />
                ))}
              </ul>
            )}
          </section>

          <section aria-label={t("Mapa completo")} className="grid gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{t("Mapa completo")}</h2>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={verTodos}
                  onChange={(e) => setVerTodos(e.target.checked)}
                />
                {t("Mostrar também o que não se aplica e o opcional")}
              </label>
            </div>
            {FASES.map((f) => {
              const passos = d.passos.filter(
                (p) =>
                  p.fase === f &&
                  (verTodos || (p.estado !== "nao_se_aplica" && p.classificacao !== "O")),
              );
              if (passos.length === 0) return null;
              return (
                <div key={f} className="grid gap-2">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    {rotuloDaFase(t, f)}
                  </h3>
                  <ul className="grid gap-2">
                    {passos.map((p) => (
                      <PassoDoGuia
                        key={p.id}
                        p={p}
                        noPlano={idsNoPlano.has(p.id)}
                        planoDisponivel={planoDisponivel}
                      />
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        </>
      ) : null}
    </div>
  );
}
