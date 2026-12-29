import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { FichaDaLp } from "@/components/marketing/lps/FichaDaLp";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { exigirAgencia } from "@/lib/marketing/so-agencia";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Landing page" };

/** A ficha de uma página. Interna da agência; no Essencial, "Meu site" é só o site de uma página. */
export default async function LandingPagePage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAgencia();
  const org = await resolveActiveOrg(await requireAuth());
  if (!org || (await planoDaOrganizacao(await createClient(), org.orgId)) === "essencial") {
    redirect("/app/site");
  }
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  return (
    <div className="p-3 sm:px-5 sm:py-5">
      <FichaDaLp key={id} id={id} />
    </div>
  );
}
