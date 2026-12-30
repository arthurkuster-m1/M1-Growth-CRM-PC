"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { CampoDeData } from "@/components/motor/CalendarioDePeriodo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/i18n/useT";
import { aplicarResultadoRapido } from "@/lib/leads/aplicar-resultado-rapido";
import type { ResultadoDaProspeccao } from "@/lib/leads/config-de-prospeccao";
import { etapaDoResultado } from "@/lib/leads/proxima-etapa";
import { somarDiasUteis } from "@/lib/leads/resultados-rapidos";
import { cn } from "@/lib/utils";

const hojeIso = () => new Intl.DateTimeFormat("en-CA").format(new Date());

/**
 * O RESULTADO RÁPIDO da ligação: um clique registra a ação na linha do tempo da oportunidade e já
 * deixa o próximo passo marcado (ex.: "Não atendeu" → tentar de novo em 1 dia útil). São os botões
 * de "Configurar a prospecção", com a mesma tag e o mesmo status que cada um muda.
 */
export function ResultadoRapidoDaLigacao({
  leadId,
  contactId,
  aberta,
  podeEditar,
  resultados,
  etapas,
  aoPerder,
  aoFeito,
}: {
  leadId: string;
  contactId: string;
  aberta: boolean;
  podeEditar: boolean;
  resultados: readonly ResultadoDaProspeccao[];
  /** As etapas do funil deste negócio. */
  etapas: ReadonlyArray<{ id: string; rotulo: string }>;
  /** "Sem interesse": abre o motivo da perda. */
  aoPerder: () => void;
  aoFeito?: () => void;
}) {
  const t = useT();
  const qc = useQueryClient();
  const [ocupado, setOcupado] = useState(false);
  const [dataDoRetorno, setDataDoRetorno] = useState(somarDiasUteis(hojeIso(), 1));
  const [retornoAberto, setRetornoAberto] = useState<string | null>(null);

  async function aplicar(r: ResultadoDaProspeccao, em?: string) {
    setOcupado(true);
    try {
      const etapa = r.perde
        ? null
        : etapaDoResultado(
            r.etapa,
            etapas.map((e) => ({ id: e.id, nome: e.rotulo })),
          );
      const proximo = r.proximo?.trim();
      await aplicarResultadoRapido({
        leadId,
        contactId,
        resultado: r.resultado?.trim() || r.rotulo,
        meio: r.meio,
        tag: r.tag,
        etapa: etapa ? { id: etapa.id, podeVoltar: r.podeVoltar } : undefined,
        proximo: proximo
          ? { texto: t(proximo), em: em ?? somarDiasUteis(hojeIso(), r.diasUteis ?? 0) }
          : undefined,
      });
      await qc.invalidateQueries({ queryKey: ["clientes"] });
      aoFeito?.();
      if (r.perde) aoPerder();
    } catch (e) {
      showApiError(e);
    } finally {
      setOcupado(false);
    }
  }

  if (!aberta) {
    return <span className="block px-2 text-sm text-muted-foreground">—</span>;
  }

  const botao =
    "h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap transition-colors hover:bg-secondary disabled:opacity-50";

  return (
    <div
      className="flex flex-wrap items-center gap-1 px-1.5 py-1"
      role="group"
      aria-label={t("Resultado da ligação")}
    >
      {/* Marcar reunião abre a agenda: tem botão próprio na ficha e no modo prospecção. */}
      {resultados
        .filter((r) => !r.agenda)
        .map((r) =>
          r.pedeData ? (
            <Popover
              key={r.id}
              open={retornoAberto === r.id}
              onOpenChange={(a) => setRetornoAberto(a ? r.id : null)}
            >
              <PopoverTrigger asChild>
                <button type="button" disabled={!podeEditar || ocupado} className={botao}>
                  {t(r.rotulo)}
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 space-y-2 p-3">
                <p className="text-xs text-muted-foreground">{t("Retornar a ligação em")}</p>
                <CampoDeData
                  valor={dataDoRetorno}
                  aoMudar={setDataDoRetorno}
                  rotulo={t("Data do retorno")}
                  limpavel={false}
                  className="w-full"
                />
                <button
                  type="button"
                  disabled={ocupado || !dataDoRetorno}
                  onClick={() => {
                    setRetornoAberto(null);
                    void aplicar(r, dataDoRetorno);
                  }}
                  className="h-8 w-full rounded-lg bg-primary text-xs font-medium text-primary-foreground disabled:opacity-50"
                >
                  {t("Registrar")}
                </button>
              </PopoverContent>
            </Popover>
          ) : (
            <button
              key={r.id}
              type="button"
              disabled={!podeEditar || ocupado}
              title={r.proximo ? t(r.proximo) : undefined}
              className={cn(botao, r.perde && "text-error-fg")}
              onClick={() => void aplicar(r)}
            >
              {t(r.rotulo)}
            </button>
          ),
        )}
    </div>
  );
}
