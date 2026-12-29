import { redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { Capa } from "@/components/marketing/Capa";
import { CalendarBlank } from "@/lib/ui/icons";
import { ConteudoDaConfiguracaoDaAgenda } from "./_conteudo";

export const dynamic = "force-dynamic";

/** O endereço direto da configuração da Agenda, que também mora no fim da própria Agenda. */
export default async function TiposDeAgendamentoPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  return (
    <div className="flex h-full flex-col gap-4 p-0 sm:p-6">
      <Capa
        tom="green"
        icone={<CalendarBlank weight="duotone" aria-hidden />}
        comTexto
        className="shrink-0 rounded-3xl"
      >
        <header className="relative z-10 grid gap-2 p-6 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">Configurar a agenda</h1>
          <p className="max-w-2xl text-sm opacity-90 sm:text-base">
            Quem atende, em quais horários e o que dá para marcar.
          </p>
        </header>
      </Capa>
      <ConteudoDaConfiguracaoDaAgenda user={user} activeOrg={activeOrg} />
    </div>
  );
}
