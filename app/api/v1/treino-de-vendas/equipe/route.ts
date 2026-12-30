/**
 * GET /api/v1/treino-de-vendas/equipe — o painel do gerente: quem treinou, acerto, evolução e onde a equipe erra.
 * Gerente ou acima, só da empresa em uso. Sai o resumo de cada pessoa, nunca a lista de respostas nem e-mail.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { lerTodas } from "@/lib/financas/servidor";
import { dataIsoNoFuso, fusoDaOrganizacao } from "@/lib/propostas/data-no-fuso";
import { montarBanco } from "@/lib/vendas/banco";
import { DIAS_DO_PAINEL, painelDaEquipe, type TreinoDaPessoa } from "@/lib/vendas/equipe";
import {
  falhaDeVendas,
  faltaOBanco,
  lerLinhas,
  lerOfertas,
  lerOuvidas,
  portaDeVendas,
} from "@/lib/vendas/guardado";
import { LICOES, itemDaLicao } from "@/lib/vendas/metodos";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const porta = await portaDeVendas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;
  if (!porta.gerente)
    return fail("forbidden", "Só o gerente vê o painel da equipe.", 403, { requestId });
  try {
    // Um dia a mais: a conta certa, no fuso da empresa, é feita em `painelDaEquipe`.
    const desde = new Date(Date.now() - (DIAS_DO_PAINEL * 2 + 1) * 86_400_000).toISOString();
    const [vinculos, treinos, feitas, fuso, { linhas }, ofertas, ouvidas] = await Promise.all([
      db
        .from("user_organizations")
        .select("user_id, role")
        .eq("organization_id", org)
        .is("revoked_at", null)
        .neq("role", "viewer"),
      lerTodas<TreinoDaPessoa>((de, ate) =>
        db
          .from("vendas_treinos")
          .select("user_id, jogo, item, tipo, resultado, em:created_at")
          .eq("organization_id", org)
          .gte("created_at", desde)
          .order("created_at", { ascending: false })
          .order("id")
          .range(de, ate),
      ),
      lerTodas<{ user_id: string; item: string }>((de, ate) =>
        db
          .from("vendas_treinos")
          .select("user_id, item")
          .eq("organization_id", org)
          .eq("resultado", 2)
          .eq("jogo", "escolha")
          .in(
            "item",
            LICOES.map((l) => itemDaLicao(l.id)),
          )
          .order("id")
          .range(de, ate),
      ),
      fusoDaOrganizacao(db, org),
      lerLinhas(db, org),
      lerOfertas(db, org),
      lerOuvidas(db, org),
    ]);
    if (vinculos.error) throw new Error(vinculos.error.message);
    const semBanco = faltaOBanco(treinos.error);
    if (treinos.error && !semBanco) throw new Error(treinos.error.message);
    if (feitas.error && !semBanco) throw new Error(feitas.error.message);

    const membros = await Promise.all(
      ((vinculos.data ?? []) as { user_id: string; role: string }[]).map(async (v) => {
        const { data } = await db.auth.admin.getUserById(v.user_id);
        const nome = data?.user?.user_metadata?.full_name as string | undefined;
        return {
          user_id: v.user_id,
          nome: nome?.trim() || "Sem nome",
          vendedor: v.role === "agent",
        };
      }),
    );
    const { itens } = montarBanco({ linhas, ofertas, ouvidas });
    const diaDe = (iso: string) => dataIsoNoFuso(new Date(iso), fuso);
    return ok(
      {
        ...painelDaEquipe({
          membros,
          treinos: treinos.data,
          feitas: feitas.data,
          objecoes: new Map(itens.map((i) => [i.chave, i.objecao])),
          hoje: diaDe(new Date().toISOString()),
          diaDe,
        }),
        semBanco,
      },
      { requestId },
    );
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}
