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

import { CaminhoDoGuia } from "./_caminho";
import { DossieEIa } from "./_dossie";
import { EstudosDoGuia } from "./_estudos";
import { IdeiasDoGuia } from "./_ideias";
import { AmbienteDoGuia } from "./_tarefa-celulas";
import { VisaoDoGuia } from "./_visao";
import { Fase0DoGuia } from "./_fase0";

/**
 * A tela do Guia: pede o perfil na primeira vez, mostra a prontidão, os próximos passos e o mapa
 * completo, e deixa dispensar, marcar como feito e criar tarefa em cada passo.
 */
export function GuiaTela({ fuso, organizacao }: { fuso: string; organizacao: string }) {
  const t = useT();
  const q = useDiagnosticoDoGuia();
  const ambiente = useMemo(() => ({ fuso, organizacao }), [fuso, organizacao]);
  const trilha = useTrilhaDoGuia({ aoVivo: true });
  const marcarItem = useMarcarItemDaTrilha();
  const [verTodos, setVerTodos] = useState(false);
  const [editandoPerfil, setEditandoPerfil] = useState(false);
  // Quem volta de uma tela de configuração (`?aba=plano`) cai na aba de onde saiu.
  const parametros = useSearchParams();
  // A aba é a que a pessoa clicou; antes disso, a do endereço (`?aba=plano`); sem nenhuma, o Caminho, ou as
  // perguntas iniciais quando a trava da Fase 0 está ligada.
  const [escolhida, setAba] = useState<AbaDoGuia | null>(null);
  const abaPedida = parametros.get("aba");
  const travada = travaAtiva(trilha.data);
  const aba: AbaDoGuia =
    escolhida ?? (abaPedida ? abaDoGuia(abaPedida) : travada ? "fase0" : "caminho");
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
              ["guia", t("Trilha")],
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
          />
        ) : null}
        {aba === "fase0" ? <Fase0DoGuia /> : null}
        {aba === "guia" ? (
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
        {aba === "estudos" ? <EstudosDoGuia /> : null}
        {aba === "dossie" ? <DossieEIa /> : null}
        {aba === "ideias" ? <IdeiasDoGuia temPerfil={!!perfil} /> : null}
      </div>
    </AmbienteDoGuia.Provider>
  );
}
