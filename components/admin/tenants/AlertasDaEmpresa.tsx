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
import {
  alertasDaEmpresa,
  type AlertaDaEmpresa,
  type GravidadeDoAlerta,
} from "@/lib/admin/alertas-da-empresa";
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
  // Todo alerta leva a algum lugar: a página onde se resolve ou o bloco desta mesma tela.
  const aqui = `/admin/tenants/${empresa.id}`;
  const destinos: Record<AlertaDaEmpresa["pagina"], { rotulo: string; href: string }> = {
    health: { rotulo: "Abrir saúde da empresa", href: `${aqui}/health` },
    lgpd: { rotulo: "Abrir solicitações", href: "/admin/lgpd" },
    lead_da_agencia: detalhe.agencia_lead
      ? { rotulo: "Abrir a venda no CRM", href: `/app/leads/${detalhe.agencia_lead.id}` }
      : { rotulo: "Ver o cadastro", href: aqui },
    acoes: { rotulo: "Ir para as ações", href: `${aqui}#empresa-acoes` },
    onboarding: { rotulo: "Ir para o onboarding", href: `${aqui}#empresa-onboarding` },
  };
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
      botoes: [destinos[a.pagina]],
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
