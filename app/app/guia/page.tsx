import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { traduzir } from "@/lib/i18n/dicionario";
import { Compass } from "@/lib/ui/icons";

import { GuiaTela } from "./_tela";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guia" };

/**
 * GUIA: a trilha de cada empresa (docs/PLANO-TRILHA-FASE-0-E-1-M1.md): perguntas iniciais, as três
 * fases com as tarefas de cada área, estudos com IA, ideias e dossiê. O título fica num bloco
 * colorido (a capa das páginas de Marketing): nunca texto solto no fundo cinza.
 *
 * Só gerente ou acima (agência); a rota de leitura repete o piso.
 */
export default async function GuiaPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  const plataforma = user.is_platform_admin && !user.support;
  if (!plataforma && ROLE_RANK[org.role] < ROLE_RANK.manager) redirect("/app");

  const t = (texto: string) => traduzir(texto, user.idioma);
  return (
    <PaginaDeMarketing
      tom="blue"
      icone={<Compass weight="duotone" aria-hidden />}
      superior={t("Marketing")}
      titulo={t("Guia")}
      descricao={t("O caminho da empresa, fase por fase: o que fazer agora e o que vem depois.")}
    >
      <GuiaTela fuso={user.timezone || "America/Sao_Paulo"} organizacao={org.name ?? ""} />
    </PaginaDeMarketing>
  );
}
