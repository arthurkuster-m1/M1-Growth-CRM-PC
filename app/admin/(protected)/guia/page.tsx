import { notFound } from "next/navigation";

import { loadAuthUser } from "@/lib/auth/server";

import { PainelDaConfiguracaoDoGuia } from "./_painel";

export const metadata = { title: "Configuração do Guia" };
export const dynamic = "force-dynamic";

/**
 * A CONFIGURAÇÃO DO GUIA: a agência edita as tarefas da trilha (o catálogo que nasce em código):
 * muda título, prazo, quem faz, link e subtarefas, exclui e cria tarefas em qualquer fase e área.
 * Vale para todas as empresas da instalação. Só platform admin.
 */
export default async function Page() {
  const usuario = await loadAuthUser();
  if (!usuario?.is_platform_admin) notFound();
  return <PainelDaConfiguracaoDoGuia />;
}
