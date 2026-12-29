import { headers } from "next/headers";

import {
  ConfiguracaoDaAgenda,
  type PropsDaConfiguracao,
} from "@/components/agenda/configuracao/ConfiguracaoDaAgenda";
import {
  enderecoDeRetorno,
  faltaParaConectarOGoogle,
  googleEstaConfigurado,
  origemLocalDosCabecalhos,
} from "@/lib/agenda/google/config";
import { PROVEDOR_GOOGLE } from "@/lib/agenda/tipos";
import { ROLE_RANK, type ActiveOrg, type AuthUser } from "@/lib/auth/types";
import { planoPermite } from "@/lib/plano/planos";
import {
  colegasPodemMexerNaAgendaLigado,
  colegasPodemVerAgendaLigado,
} from "@/lib/schemas/settings";
import { createClient } from "@/lib/supabase/server";
import { fusoUtilizavel } from "@/lib/tempo/fusos";

/** O que a configuração da Agenda precisa do servidor; o resto ela lê pelas rotas. */
export async function dadosDaConfiguracaoDaAgenda(
  user: Pick<AuthUser, "id" | "is_platform_admin" | "support">,
  activeOrg: Pick<ActiveOrg, "orgId" | "role" | "timezone" | "plano">,
): Promise<PropsDaConfiguracao> {
  const supabase = await createClient();
  const comGoogle = planoPermite(activeOrg.plano ?? "completo", "/api/v1/agenda/google");
  const configurado = comGoogle && (await googleEstaConfigurado());
  const [org, conexoes, falta, cabecalhos] = await Promise.all([
    supabase.from("organizations").select("settings").eq("id", activeOrg.orgId).maybeSingle(),
    supabase
      .from("calendar_connections")
      .select("account_email")
      .eq("organization_id", activeOrg.orgId)
      .eq("user_id", user.id)
      .eq("provider", PROVEDOR_GOOGLE)
      .neq("status", "disconnected")
      .order("account_email"),
    comGoogle && !configurado ? faltaParaConectarOGoogle() : [],
    headers(),
  ]);
  const settings = org.data?.settings;
  return {
    podeGerenciar:
      (user.is_platform_admin && !user.support) || ROLE_RANK[activeOrg.role] >= ROLE_RANK.manager,
    podeAdministrar: ROLE_RANK[activeOrg.role] >= ROLE_RANK.admin,
    colegasPodemMexer: colegasPodemMexerNaAgendaLigado(settings),
    colegasPodemVer: colegasPodemVerAgendaLigado(settings),
    google: comGoogle
      ? {
          configurado,
          falta,
          contaConectada: conexoes.data?.map((c) => c.account_email).join(", ") || null,
          enderecoDeRetorno: enderecoDeRetorno(origemLocalDosCabecalhos(cabecalhos) ?? undefined),
          linkDeConfiguracao: user.is_platform_admin && !user.support ? "/admin/google" : undefined,
        }
      : null,
    fuso: fusoUtilizavel(activeOrg.timezone),
  };
}

/** A configuração inteira, para as páginas que não são a própria Agenda. */
export async function ConteudoDaConfiguracaoDaAgenda({
  user,
  activeOrg,
}: {
  user: Parameters<typeof dadosDaConfiguracaoDaAgenda>[0];
  activeOrg: Parameters<typeof dadosDaConfiguracaoDaAgenda>[1];
}) {
  return <ConfiguracaoDaAgenda {...await dadosDaConfiguracaoDaAgenda(user, activeOrg)} />;
}
