import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { Button } from "@/components/ui/button";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { Lock } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plano" };

/**
 * Para onde o `proxy.ts` leva quem abre uma página fora do plano da empresa. Quem está no Completo
 * (ou acabou de mudar para ele) não tem o que ler aqui e segue para o Início.
 */
export default async function ForaDoPlanoPage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (org?.plano !== "essencial") redirect("/app");

  return (
    <PaginaDeMarketing
      tom="orange"
      icone={<Lock weight="duotone" aria-hidden />}
      superior="Seu plano: Essencial"
      titulo="Esta página é do plano Completo"
      descricao="O plano Essencial tem Início, Agenda, Inbox, Clientes, Kanban e Meu site."
    >
      <section className="grid gap-4 rounded-2xl border bg-card p-4 sm:p-5">
        <p className="text-sm">
          Se a sua empresa já usou esta página antes, os dados continuam guardados e voltam a
          aparecer com o plano Completo. Para mudar de plano, fale com quem cuida do seu sistema.
        </p>
        <Button asChild className="h-11 w-full sm:w-fit">
          <Link href="/app/inicio">Voltar ao Início</Link>
        </Button>
      </section>
    </PaginaDeMarketing>
  );
}
