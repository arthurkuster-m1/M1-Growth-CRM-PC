/**
 * POST /api/v1/guia/estudos/gerar — "Preencher com IA": gera UM estudo como RASCUNHO com a chave de IA
 * que a agência atribuiu à empresa. Grava com a etiqueta "gerado por IA", registra tokens e custo
 * por empresa, respeita o teto mensal da chave. Org da org ativa, nunca do corpo.
 */
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { IDS_DOS_ESTUDOS } from "@/lib/guia/estudos";
import { enviarEstudoParaPagina, gerarEstudoComIa } from "@/lib/guia/estudos-guardado";
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { raioXDasRespostas } from "@/lib/guia/raio-x";
import { SEM_ESTUDOS, autorizarGuia, comTrilhaDaEmpresa, lerCorpo } from "@/lib/guia/servidor";
import { baseDoCronogramaInicial, hojeEmSaoPaulo } from "@/lib/guia/cronograma";
import { lerMotoresLigados, lerRaioXEditado, lerTrilhaGuardada } from "@/lib/guia/trilha-guardado";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
export const maxDuration = 130;

const corpoSchema = z
  .object({ estudo: z.enum(IDS_DOS_ESTUDOS), comPesquisa: z.boolean().default(false) })
  .strict();

export async function POST(req: Request): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarGuia(true);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, userId, requestId } = a;
    const corpo = await lerCorpo(req, corpoSchema, requestId);
    if (!corpo.ok) return corpo.response;

    try {
      const [trilha, editado, motores] = await Promise.all([
        lerTrilhaGuardada(supabase, orgId),
        lerRaioXEditado(supabase, orgId),
        lerMotoresLigados(supabase, orgId),
      ]);
      const r = await gerarEstudoComIa(supabase, {
        orgId,
        userId,
        estudo: corpo.dados.estudo,
        comPesquisa: corpo.dados.comPesquisa,
        base: baseDoCronogramaInicial(
          trilha.respostas,
          motores.motores.map((m) => m.motorId),
          hojeEmSaoPaulo(),
        ),
        raioX: raioXDasRespostas(trilha.respostas, editado.editados),
      });
      if (!r.ok) {
        const msg = {
          sem_chave: "A agência ainda não liberou uma chave de IA para esta empresa.",
          teto_do_mes: "O teto de gasto do mês desta chave de IA foi atingido.",
          ia_falhou: "A IA não respondeu. Tente de novo em instantes.",
          banco: "Não foi possível guardar o rascunho.",
          sem_pesquisa: "O provedor desta chave não tem pesquisa na web. Use o modo com prompt.",
        }[r.motivo];
        const status =
          r.motivo === "sem_chave" || r.motivo === "teto_do_mes"
            ? 409
            : r.motivo === "sem_pesquisa"
              ? 422
              : 502;
        return fail(r.motivo, msg, status, { requestId });
      }
      await audit({
        organizationId: orgId,
        actorUserId: userId,
        action: "guia.estudo_gerado_ia",
        resourceType: "guia_estudos",
        resourceId: orgId,
        requestId,
        metadata: { estudo: corpo.dados.estudo, custoCents: r.custoCents },
      });
      // A IA também preenche o RASCUNHO da página da Estratégia, se ela estiver vazia (nunca publica).
      const envio = await enviarEstudoParaPagina(supabase, {
        orgId,
        userId,
        estudo: corpo.dados.estudo,
        substituir: false,
      }).catch(() => null);
      return ok(
        {
          estudo: corpo.dados.estudo,
          geradoEm: r.geradoEm,
          pagina: envio?.ok ? envio.pagina : null,
          paginaMotivo: envio && !envio.ok ? envio.motivo : null,
        },
        { requestId },
      );
    } catch (e) {
      if (faltaMigrationDoGuia(e as { code?: string; message?: string }))
        return fail("guia_sem_migration", SEM_ESTUDOS, 503, { requestId });
      return fail("internal_error", "Não foi possível gerar o estudo.", 500, { requestId });
    }
  });
}
