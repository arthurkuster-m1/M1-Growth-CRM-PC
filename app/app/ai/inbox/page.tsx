import { redirect } from "next/navigation";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { Bell } from "@/lib/ui/icons";
import { AgentInboxList } from "./_components/AgentInboxList";

export const dynamic = "force-dynamic";

export default async function AgentInboxPage() {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) redirect("/app");
  const canResolve = ROLE_RANK[activeOrg.role] >= ROLE_RANK.agent;
  const idioma = user.idioma;

  return (
    <PaginaDeMarketing
      tom="orange"
      icone={<Bell />}
      superior={activeOrg.name}
      titulo={traduzir("Central de avisos", idioma)}
      descricao="Tudo o que precisa de alguém da equipe. Toque na linha para ir direto ao assunto, ou na setinha para ver o contexto."
    >
      <AgentInboxList canResolve={canResolve} />
    </PaginaDeMarketing>
  );
}
