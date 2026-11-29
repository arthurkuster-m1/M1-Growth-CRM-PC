import type { Metadata } from "next";

import { CronogramaDoCliente } from "@/components/marketing/cronograma/CronogramaDoCliente";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { CronogramaDaTrilha } from "@/components/marketing/cronograma/CronogramaDaTrilha";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { CalendarBlank } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Cronograma" };

/** Cronograma: as metas, o caminho até elas e as tarefas da semana (agência e cliente). */
export default async function CronogramaPage() {
  const user = await requireAuth();
  const t = (texto: string) => traduzir(texto, user.idioma);
  const org = await resolveActiveOrg(user);
  // A trilha do Guia é da agência: gerente ou acima, e nunca no modo "ver como cliente".
  const mostraTrilha = !!org && roleAtLeast(org.role, "manager") && !user.support;

  return (
    <PaginaDeMarketing
      tom="green"
      icone={<CalendarBlank weight="duotone" aria-hidden />}
      superior={t("Marketing")}
      titulo={t("Cronograma")}
      descricao={t(
        "As metas, o caminho até elas e as tarefas da semana: o que é da agência e o que é do cliente.",
      )}
    >
      <CronogramaDoCliente />
      {mostraTrilha ? (
        <div className="mt-10">
          <CronogramaDaTrilha />
        </div>
      ) : null}
    </PaginaDeMarketing>
  );
}
