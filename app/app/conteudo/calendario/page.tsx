import type { Metadata } from "next";

import { CalendarioDePecas } from "@/components/conteudo/CalendarioDePecas";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { requireAuth } from "@/lib/auth/server";
import { CalendarBlank } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Calendário · Produção de conteúdo" };

export default async function CalendarioPage() {
  await requireAuth();
  return (
    <TelaDeConteudo
      tom="blue"
      icone={<CalendarBlank weight="duotone" aria-hidden />}
      titulo="Calendário"
      descricao="Cada peça no seu dia, por semana ou por mês, junto com o que o planejamento pede."
    >
      <CalendarioDePecas />
    </TelaDeConteudo>
  );
}
