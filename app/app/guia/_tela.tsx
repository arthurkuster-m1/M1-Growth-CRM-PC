"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { useT } from "@/hooks/i18n/useT";
import { useDiagnosticoDoGuia } from "@/hooks/guia/useDiagnosticoDoGuia";
import { useMarcarItemDaTrilha, useTrilhaDoGuia } from "@/hooks/guia/useTrilhaDoGuia";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/types";
import { abaDoGuia, type AbaDoGuia } from "@/lib/guia/retorno";
import { travaAtiva } from "@/lib/guia/trava";
import { FASES_DA_TRILHA } from "@/lib/guia/trilha";

import { CaminhoDoGuia } from "./_caminho";
import { DossieEIa } from "./_dossie";
import { EstudosDoGuia } from "./_estudos";
import { IdeiasDoGuia } from "./_ideias";
import { AmbienteDoGuia } from "./_tarefa-celulas";
import { Fase0DoGuia } from "./_fase0";

/**
 * A tela do Guia. O CAMINHO é a aba principal: o foco, as tarefas (as três fases numa lista só) e a conta.
 * As outras abas alimentam o Caminho (perguntas, estudos, ideias) ou levam o resultado para fora (dossiê).
 */
export function GuiaTela({ fuso, organizacao }: { fuso: string; organizacao: string }) {
  const t = useT();
  const q = useDiagnosticoDoGuia();
  const ambiente = useMemo(() => ({ fuso, organizacao }), [fuso, organizacao]);
  const trilha = useTrilhaDoGuia({ aoVivo: true });
  const marcarItem = useMarcarItemDaTrilha();
  const parametros = useSearchParams();
  // A aba mora no endereço (`?aba=estudos`): recarregar, voltar de outra tela ou tocar num link do próprio
  // Guia cai no lugar certo. Sem nenhuma, o Caminho, ou as perguntas iniciais com a trava ligada.
  const setAba = (id: AbaDoGuia) => window.history.replaceState(null, "", `/app/guia?aba=${id}`);
  const fasePedida = FASES_DA_TRILHA.find((f) => String(f) === parametros.get("fase"));
  const abaPedida = parametros.get("aba");
  const travada = travaAtiva(trilha.data);
  const aba: AbaDoGuia = abaPedida ? abaDoGuia(abaPedida) : travada ? "fase0" : "caminho";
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

  const { perfil } = q.data;
  return (
    <AmbienteDoGuia.Provider value={ambiente}>
      <div className="flex flex-col gap-5">
        <div
          role="tablist"
          aria-label={t("Seções do Guia")}
          className="-mx-3 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-3 pb-1 text-base sm:mx-0 sm:flex-wrap sm:overflow-visible sm:rounded-xl sm:bg-secondary sm:p-1 sm:px-1 [&::-webkit-scrollbar]:hidden"
        >
          {(
            [
              ["caminho", t("Caminho")],
              ["fase0", t("Perguntas iniciais")],
              ["estudos", t("Estudos")],
              ["ideias", t("Ideias")],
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
        {aba === "caminho" ? (
          <CaminhoDoGuia
            trilha={trilha.data ?? null}
            erro={trilha.isError}
            aoResponder={() => setAba("fase0")}
            passosFeitos={passosFeitos}
            perfil={perfil}
            faseInicial={fasePedida}
            onMarcar={(itemId, feito) =>
              marcarItem.mutate(
                { itemId, feito },
                {
                  onSuccess: () =>
                    registrarDesfazer({
                      rotulo: "Marcação do Guia",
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
        {aba === "fase0" ? <Fase0DoGuia /> : null}
        {aba === "estudos" ? <EstudosDoGuia /> : null}
        {aba === "dossie" ? <DossieEIa /> : null}
        {aba === "ideias" ? <IdeiasDoGuia temPerfil={!!perfil} /> : null}
      </div>
    </AmbienteDoGuia.Provider>
  );
}
