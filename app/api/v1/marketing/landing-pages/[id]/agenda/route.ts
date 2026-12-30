/**
 * GET /api/v1/marketing/landing-pages/[id]/agenda?servico=&profissional= — o que a ficha precisa para
 * configurar a agenda da página: os tipos de agendamento, quem atende, quem tem o Google conectado e
 * os horários livres de verdade (as regras da página são aplicadas na tela, para a prévia ser na
 * hora). Manager+.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { QUALQUER_PROFISSIONAL } from "@/lib/agenda/pagina-publica";
import { fail, ok } from "@/lib/api/wrappers";
import { logger } from "@/lib/logger";
import type { DadosDaAgendaDaPagina } from "@/lib/marketing/agenda-da-pagina";
import {
  empresaDaLandingPage,
  livresDaLandingPage,
  padraoDaLandingPage,
  servicosDaLandingPage,
} from "@/lib/marketing/agenda-da-pagina-servidor";
import { autorizarCampanhas } from "@/lib/marketing/campanhas-servidor";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const buscaSchema = z.object({
  servico: z.string().uuid().optional().catch(undefined),
  profissional: z.string().uuid().optional().catch(undefined),
});

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx): Promise<Response> {
  const a = await autorizarCampanhas("manager", false);
  if (!a.ok) return a.response;
  const pagina = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!pagina.success)
    return fail("not_found", a.t("Landing page não encontrada."), 404, { requestId: a.requestId });
  const busca = buscaSchema.parse(Object.fromEntries(req.nextUrl.searchParams));
  // A chave de serviço lê o nome de quem atende; a empresa vem da sessão.
  const admin = createAdminClient();
  try {
    const [empresa, servicos, conexoes] = await Promise.all([
      empresaDaLandingPage(admin, a.orgId),
      servicosDaLandingPage(admin, a.orgId),
      admin
        .from("calendar_connections")
        .select("user_id")
        .eq("organization_id", a.orgId)
        .eq("provider", "google_calendar")
        .eq("status", "healthy"),
    ]);
    if (!empresa) return fail("not_found", a.t("Empresa não encontrada."), 404);
    const padrao = await padraoDaLandingPage(admin, a.orgId, pagina.data, servicos);
    const servico = servicos.find((s) => s.id === busca.servico) ?? padrao;
    const livres = servico
      ? await livresDaLandingPage(
          admin,
          empresa,
          servico,
          busca.profissional ?? QUALQUER_PROFISSIONAL,
        )
      : null;
    const dados: DadosDaAgendaDaPagina = {
      fuso: empresa.fuso,
      padrao: padrao?.id ?? "",
      servicos: servicos.map(({ id, nome, minutos, evento, profissionais }) => ({
        id,
        nome,
        minutos,
        evento: evento ?? null,
        profissionais,
      })),
      com_google: (conexoes.data ?? []).map((c) => c.user_id),
      livres: livres ?? {},
    };
    return ok(dados, { requestId: a.requestId });
  } catch (erro) {
    logger.error("[landing-pages] a agenda da página não carregou", {
      organization_id: a.orgId,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return fail("internal_error", a.t("Não foi possível carregar a agenda."), 500, {
      requestId: a.requestId,
    });
  }
}
