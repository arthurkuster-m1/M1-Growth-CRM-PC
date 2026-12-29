/**
 * GET /api/v1/guia/trilha — as respostas da Fase 0 e as marcas à mão da trilha da empresa ativa, com
 * o que falta para liberar o app e o alvo do período. Só leitura (manager+). Sem a migration 0708,
 * devolve `disponivel: false` e o Guia segue funcionando.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { alvoDoMes } from "@/lib/guia/calculadora-do-caminho";
import { faltandoParaLiberar } from "@/lib/guia/onboarding";
import { autorizarGuia, comTrilhaDaEmpresa } from "@/lib/guia/servidor";
import { ACOES } from "@/lib/guia/trilha";
import {
  lerMotoresLigados,
  lerOrdemDaTrilha,
  lerTarefasDaTrilha,
  lerTrilhaGuardada,
} from "@/lib/guia/trilha-guardado";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarGuia(false);
  if (!a.ok) return a.response;
  return comTrilhaDaEmpresa(a.orgId, async () => {
    const { supabase, orgId, requestId, edicoesDoCatalogo: edicoes } = a;
    try {
      const [t, tarefas, motores, ordem] = await Promise.all([
        lerTrilhaGuardada(supabase, orgId),
        lerTarefasDaTrilha(supabase, orgId),
        lerMotoresLigados(supabase, orgId),
        lerOrdemDaTrilha(supabase, orgId),
      ]);
      return ok(
        {
          // O catálogo em vigor, só quando a agência o editou (o resto da tela já tem o de código).
          catalogo: edicoes > 0 ? [...ACOES] : null,
          disponivel: t.disponivel,
          respostas: t.respostas,
          liberadoEm: t.liberadoEm,
          exigida: t.exigida,
          feitas: t.feitas,
          tarefasDisponivel: tarefas.disponivel,
          tarefas: tarefas.tarefas,
          inicios: tarefas.inicios,
          ordemDisponivel: ordem.disponivel,
          ordem: ordem.ordem,
          motoresDisponivel: motores.disponivel,
          motores: motores.motores,
          faltando: faltandoParaLiberar(t.respostas).map((p) => p.id),
          alvo: alvoDoMes(t.respostas),
        },
        { requestId },
      );
    } catch {
      return fail("internal_error", "Não foi possível ler a trilha do Guia.", 500, { requestId });
    }
  });
}
