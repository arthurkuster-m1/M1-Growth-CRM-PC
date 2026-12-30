import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ConvitesDaAgencia } from "@/components/agencia/ConvitesDaAgencia";
import { MatrizDaEquipe } from "@/components/agencia/MatrizDaEquipe";
import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { clientesDaAgencia, ehSuperAdminPleno } from "@/lib/agencia/acesso";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { Users } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Equipe" };

/**
 * MODO AGÊNCIA · Equipe: o super-admin escolhe quais clientes cada pessoa da equipe gere. Acesso a
 * um cliente = a pessoa ser membro (gestor ou admin) da organização dele; cada pessoa, depois,
 * escolhe no seletor de clientes quais dos dela quer ver agora.
 */
export default async function EquipeDaAgenciaPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  if (!ehSuperAdminPleno(user)) redirect("/403");
  const clientes = await clientesDaAgencia(user);

  const db = createAdminClient();
  const { data: membros } = await db
    .from("user_organizations")
    .select("user_id")
    .eq("organization_id", org.orgId)
    .is("revoked_at", null);
  const ids = ((membros ?? []) as Array<{ user_id: string }>)
    .map((m) => m.user_id)
    .filter((id) => id !== user.id);
  const [{ data: associacoes }, pessoas] = await Promise.all([
    ids.length
      ? db
          .from("user_organizations")
          .select("user_id, organization_id, role")
          .in("user_id", ids)
          .in(
            "organization_id",
            clientes.map((c) => c.id),
          )
          .is("revoked_at", null)
      : Promise.resolve({
          data: [] as Array<{ user_id: string; organization_id: string; role: string }>,
        }),
    Promise.all(
      ids.map(async (id) => {
        const { data } = await db.auth.admin.getUserById(id);
        const u = data?.user;
        return {
          id,
          nome: (u?.user_metadata?.full_name as string | undefined) || u?.email || id.slice(0, 8),
        };
      }),
    ),
  ]);
  const equipe = pessoas
    .map((p) => ({
      ...p,
      acessos: Object.fromEntries(
        ((associacoes ?? []) as Array<{ user_id: string; organization_id: string; role: string }>)
          .filter((a) => a.user_id === p.id)
          .map((a) => [a.organization_id, a.role]),
      ),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  return (
    <PaginaDaAgencia
      tom="brown"
      icone={<Users weight="duotone" aria-hidden />}
      titulo="Equipe e clientes"
      descricao="Convide funcionários e escolha quais clientes cada pessoa da equipe gere. Ela escolhe, entre os dela, o que quer ver em cada momento."
    >
      {/* A rota do convite exige admin da empresa ativa. */}
      {ROLE_RANK[org.role] >= ROLE_RANK.admin ? <ConvitesDaAgencia agencia={org.name} /> : null}
      <MatrizDaEquipe
        equipe={equipe}
        clientes={clientes.map((c) => ({ id: c.id, name: c.name }))}
      />
    </PaginaDaAgencia>
  );
}
