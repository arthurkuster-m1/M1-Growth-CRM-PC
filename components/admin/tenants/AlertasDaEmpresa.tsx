"use client";

import {
  ContagemDeAlertas,
  ListaDeAlertas,
  useListaDeAlertas,
} from "@/components/alertas/ListaDeAlertas";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import type { TenantDetailResponse } from "@/hooks/useTenantDetail";
import type { TenantHealthResponse } from "@/hooks/useTenantHealth";
import { alertasDaEmpresa, type GravidadeDoAlerta } from "@/lib/admin/alertas-da-empresa";
import { chaveDoDia, type TomDoAlerta } from "@/lib/alertas/alertas";

const TOM: Record<GravidadeDoAlerta, TomDoAlerta> = {
  critico: "alta",
  atencao: "media",
  info: "info",
};

/** "Alertas": as informações importantes sobre a empresa agora (ver `lib/admin/alertas-da-empresa.ts`). */
export function AlertasDaEmpresa({
  detalhe,
  health,
}: {
  detalhe: TenantDetailResponse["data"];
  health?: TenantHealthResponse | null;
}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const empresa = detalhe.organization;
  const lista = useListaDeAlertas(
    alertasDaEmpresa({
      organization: empresa,
      counts: detalhe.counts,
      health,
      mensalidade: detalhe.mensalidade,
      formatarDia: (iso) =>
        new Intl.DateTimeFormat(tag, { dateStyle: "short", timeZone: "UTC" }).format(new Date(iso)),
    }).map((a) => ({
      id: a.id,
      chave: chaveDoDia(`empresa:${empresa.id}:${a.id}:${a.gravidade}`),
      assunto: a.id,
      titulo: a.assunto,
      rotulo: a.resumo,
      tom: TOM[a.gravidade],
      dados: [
        { rotulo: "Cliente", valor: empresa.display_name },
        ...(a.detalhe ? [{ rotulo: "Detalhe", valor: a.detalhe }] : []),
      ],
      textos: [t(a.texto)],
      botoes:
        a.pagina === "health"
          ? [{ rotulo: "Abrir saúde da empresa", href: `/admin/tenants/${empresa.id}/health` }]
          : a.pagina === "lgpd"
            ? [{ rotulo: "Abrir solicitações", href: "/admin/lgpd" }]
            : [],
    })),
  );
  return (
    <section className="rounded-2xl border border-border bg-card p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-xs font-medium tracking-wide text-text-muted uppercase">
          {t("Alertas")}
        </h2>
        <ContagemDeAlertas grupos={lista.visiveis} />
      </div>
      <ListaDeAlertas
        lista={lista}
        vazio={<p className="text-sm text-text-muted">{t("Nada exige atenção agora.")}</p>}
      />
    </section>
  );
}
