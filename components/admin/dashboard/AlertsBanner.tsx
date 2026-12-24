"use client";
import type { AlertItem, AlertKind } from "@/app/api/v1/admin/dashboard/kpis/route";
import {
  ContagemDeAlertas,
  ListaDeAlertas,
  useListaDeAlertas,
} from "@/components/alertas/ListaDeAlertas";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useT } from "@/hooks/i18n/useT";
import { chaveDoDia, type TomDoAlerta } from "@/lib/alertas/alertas";
import { Bell, CheckCircle } from "@/lib/ui/icons";

const TOM: Record<AlertItem["severity"], TomDoAlerta> = {
  critical: "alta",
  warning: "media",
  info: "info",
};

const O_QUE_E: Record<AlertKind, { rotulo: string; botao: string }> = {
  waha_ban: { rotulo: "WhatsApp com problema", botao: "Abrir saúde da empresa" },
  lgpd_at_risk: { rotulo: "Prazo de LGPD", botao: "Abrir solicitações" },
  ai_budget: { rotulo: "Orçamento de IA", botao: "Abrir saúde da empresa" },
  tenant_pending_overflow: { rotulo: "Conversas esperando", botao: "Abrir saúde da empresa" },
};

/** Os alertas de todas as empresas: uma linha por cliente, com o que aconteceu em cada um. */
export function AlertsBanner({ alerts }: { alerts: AlertItem[] }) {
  const t = useT();
  const lista = useListaDeAlertas(
    alerts.map((a) => {
      const tipo = O_QUE_E[a.kind];
      // Estes dois são calculados a cada leitura: a data deles é sempre "agora".
      const calculado = a.kind === "ai_budget" || a.kind === "tenant_pending_overflow";
      return {
        id: a.id,
        chave: calculado ? chaveDoDia(`${a.id}:${a.severity}`) : `${a.id}:${a.message}`,
        assunto: a.tenant_id,
        titulo: a.tenant_name,
        rotulo: tipo?.rotulo ?? "Verificar",
        rotuloDoGrupo: "Verificar cliente",
        tom: TOM[a.severity],
        ficha: { rotulo: "Abrir a empresa", href: `/admin/tenants/${a.tenant_id}` },
        textos: [a.message],
        botoes: [{ rotulo: tipo?.botao ?? "Abrir", href: a.link }],
        quando: calculado ? undefined : a.created_at,
      };
    }),
  );
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center justify-between gap-2 text-base">
          <span className="flex items-center gap-2">
            <Bell size={18} weight="fill" aria-hidden />
            {t("Alertas ativos")}
          </span>
          <ContagemDeAlertas grupos={lista.visiveis} />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ListaDeAlertas
          lista={lista}
          vazio={
            <p className="flex items-center gap-3 text-sm text-muted-foreground">
              <CheckCircle className="h-5 w-5 shrink-0 text-success" aria-hidden />
              {t("Nenhum alerta crítico no momento. Tudo certo!")}
            </p>
          }
        />
      </CardContent>
    </Card>
  );
}
