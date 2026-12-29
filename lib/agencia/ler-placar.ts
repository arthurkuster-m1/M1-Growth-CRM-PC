import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { contaDaMeta } from "@/lib/guia/calculadora-do-caminho";
import { ler } from "@/lib/guia/coletar-sinais";
import { lerMedidoNoCrm } from "@/lib/guia/medido-no-crm";
import { lerPassosFeitos } from "@/lib/guia/passos-feitos";
import { semanaDaEmpresa } from "@/lib/guia/semana";
import { comTrilhaDaEmpresa } from "@/lib/guia/servidor";
import {
  lerMotoresLigados,
  lerTarefasDaTrilha,
  lerTrilhaGuardada,
} from "@/lib/guia/trilha-guardado";
import { chaveDoDia, inicioDoDia, somarDias } from "@/lib/inicio/datas";

import {
  periodoDoPlacar,
  placarDoCliente,
  type ClienteNoPlacar,
  type NumerosDaSemana,
  type SemanaDoPlacar,
} from "./placar";

const FUSO_PADRAO = "America/Sao_Paulo";

/** O placar de UM cliente. Quem chama já conferiu que a pessoa administra esta empresa. */
export async function lerPlacarDoCliente(
  db: SupabaseClient,
  org: { id: string; timezone: string | null; currency: string | null },
  qual: SemanaDoPlacar,
  agora: Date = new Date(),
): Promise<ClienteNoPlacar> {
  const fuso = org.timezone || FUSO_PADRAO;
  const p = periodoDoPlacar(chaveDoDia(agora, fuso), qual);
  // Se o Guia do cliente falhar, o placar mostra a semana mesmo assim, só que sem a meta.
  const [numeros, guia] = await Promise.all([
    lerNumeros(db, org.id, p.de, p.ate, fuso),
    ler(() => lerGuia(db, org.id)),
  ]);
  const g = guia.ok ? guia.valor : null;
  return placarDoCliente({
    id: org.id,
    moeda: org.currency || "BRL",
    numeros,
    parte: p.parte,
    meta: g?.meta ?? null,
    foco: g?.foco ?? null,
  });
}

async function lerNumeros(
  db: SupabaseClient,
  orgId: string,
  de: string,
  ate: string,
  fuso: string,
): Promise<NumerosDaSemana> {
  const inicio = inicioDoDia(de, fuso).toISOString();
  const fim = inicioDoDia(somarDias(ate, 1), fuso).toISOString();
  const contar = (tabela: string, colunas = "id") =>
    db.from(tabela).select(colunas, { count: "exact", head: true }).eq("organization_id", orgId);
  const [contatos, bons, clientes, agendados, compareceram, anuncios] = await Promise.all([
    contar("crm_leads").gte("created_at", inicio).lt("created_at", fim),
    contar("crm_leads", "id, contato:contacts!inner(is_mql)")
      .gte("created_at", inicio)
      .lt("created_at", fim)
      .eq("contato.is_mql", true),
    contar("crm_leads").eq("status", "won").gte("closed_at", inicio).lt("closed_at", fim),
    contar("calendar_appointments")
      .neq("status", "cancelled")
      .gte("starts_at", inicio)
      .lt("starts_at", fim),
    contar("calendar_appointments")
      .eq("status", "completed")
      .gte("starts_at", inicio)
      .lt("starts_at", fim),
    db
      .from("demand_campaign_days")
      .select("spend")
      .eq("organization_id", orgId)
      .gte("day", de)
      .lte("day", ate)
      .limit(1_000),
  ]);
  for (const x of [contatos, bons, clientes, agendados, compareceram, anuncios])
    if (x.error) throw x.error;
  const gastos = (anuncios.data ?? []) as Array<{ spend: number | string | null }>;
  return {
    contatos: contatos.count ?? 0,
    bons: bons.count ?? 0,
    clientes: clientes.count ?? 0,
    agendados: agendados.count ?? 0,
    compareceram: compareceram.count ?? 0,
    gastoCents: Math.round(100 * gastos.reduce((a, d) => a + Number(d.spend ?? 0), 0)),
  };
}

/** A meta do mês e o foco da semana, iguais aos que o Guia do cliente mostra. */
async function lerGuia(db: SupabaseClient, orgId: string) {
  const [guardada, tarefas, motores, medido, passosFeitos] = await Promise.all([
    lerTrilhaGuardada(db, orgId),
    lerTarefasDaTrilha(db, orgId),
    lerMotoresLigados(db, orgId),
    lerMedidoNoCrm(db, orgId),
    lerPassosFeitos(db, orgId).catch((): ReadonlySet<string> => new Set()),
  ]);
  return comTrilhaDaEmpresa(orgId, async () => {
    const x = semanaDaEmpresa({
      respostas: guardada.respostas,
      feitas: guardada.feitas,
      passosFeitos,
      tarefas: tarefas.tarefas,
      motores: motores.motores.map((m) => m.motorId),
      medido,
    });
    if (!x) return null;
    const conta = contaDaMeta(x.caminho);
    const foco = x.semana.foco;
    const abertas = foco?.itens.filter((i) => i.estado !== "concluida") ?? [];
    return {
      meta: {
        contatos: conta.contatos,
        // Onde ninguém marca MQL, zero bons não quer dizer que os contatos são ruins.
        bons: medido.mqls ? conta.mqls : null,
        clientes: x.caminho.plano?.porMes ?? null,
        verbaCents: x.caminho.plano ? conta.verba : null,
      },
      foco: foco && {
        titulo: foco.titulo,
        prontas: foco.itens.length - abertas.length,
        total: foco.itens.length,
        proxima: abertas[0]?.titulo ?? null,
      },
    };
  });
}
