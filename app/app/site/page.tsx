import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { Globe } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Meu site" };

const O_QUE_VAI_TER = [
  "A logo e as cores da empresa",
  "Os serviços, com preço e duração",
  "O botão do WhatsApp",
  "O botão de agendar, ligado à Agenda",
];

/**
 * MEU SITE — a página da empresa na internet. Por enquanto só diz o que vem; o editor e a página
 * pública são a fase 4 do plano Essencial.
 */
export default async function MeuSitePage() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");

  return (
    <PaginaDeMarketing
      tom="blue"
      icone={<Globe weight="duotone" aria-hidden />}
      superior="Na internet"
      titulo="Meu site"
      estado="Em breve"
      descricao={`A página de ${org.name} para mostrar os serviços e receber agendamentos.`}
    >
      <section className="grid gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="text-base font-semibold">O que vai ter aqui</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {O_QUE_VAI_TER.map((item) => (
            <li key={item} className="rounded-xl border px-3 py-2.5 text-sm">
              {item}
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          Estamos construindo esta página. Você não precisa fazer nada agora.
        </p>
      </section>
    </PaginaDeMarketing>
  );
}
