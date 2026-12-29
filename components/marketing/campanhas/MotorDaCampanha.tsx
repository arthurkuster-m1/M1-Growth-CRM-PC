"use client";

import { ProspectingClient } from "@/app/app/prospecting/_client";
import { ImportarLeadsDaCampanha } from "@/components/marketing/campanhas/ImportarLeadsDaCampanha";
import { LotesDaCampanha } from "@/components/marketing/campanhas/LotesDaCampanha";
import { useAuth } from "@/hooks/auth/AuthProvider";
import { useT } from "@/hooks/i18n/useT";
import { ROLE_RANK } from "@/lib/auth/types";

/**
 * O motor de extração de leads da campanha de prospecção. (Os disparos viraram automações: aba
 * «Automações» da campanha.)
 */
export function MotorDaCampanha({ campanhaId }: { campanhaId: string }) {
  const t = useT();
  const { activeOrg } = useAuth();
  const papel = activeOrg?.role ?? null;
  if (!papel || ROLE_RANK[papel] < ROLE_RANK.admin) {
    return (
      <p className="rounded-2xl border border-dashed bg-card p-5 text-sm text-muted-foreground">
        {t("A extração de leads é só para administradores.")}
      </p>
    );
  }
  return (
    <div className="grid gap-6">
      <ProspectingClient campanhaId={campanhaId} />
      <ImportarLeadsDaCampanha campanhaId={campanhaId} />
      <LotesDaCampanha campanhaId={campanhaId} />
    </div>
  );
}
