/**
 * O relógio dos gatilhos «Cliente sumido» e «Clientes de uma lista»: acha quem se encaixa e emite o evento para a
 * automação que pediu. Roda dentro do cron `lead-time-triggers` (de hora em hora).
 *
 * `crm_listas_disparos` guarda a última vez de cada automação com cada cliente: é o que impede repetir.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { partesNoFuso } from "@/lib/agenda/fuso";
import { carregaRegrasDeRelogio } from "@/lib/automation/regras-de-relogio";
import { logger } from "@/lib/logger";

import {
  GATILHO_DA_LISTA,
  GATILHO_SUMIDO,
  cotaDaHora,
  deveDisparar,
  lerGatilhoDeClientes,
  passaNoFiltro,
  ultimoContato,
  type Disparo,
} from "./filtro";
import { comCampanhas, idsDaLista, lerClientes, lerLista, type ClienteDaLista } from "./servidor";

/** Quantos clientes cada automação começa por hora; o resto fica para a hora seguinte. */
export const MAX_POR_RODADA = 200;

export async function varrerClientes(
  admin: SupabaseClient,
  agora: Date,
): Promise<{ emitidos: number; falhas: number }> {
  const resumo = { emitidos: 0, falhas: 0 };
  const { data: regras, error } = await carregaRegrasDeRelogio(admin, [
    GATILHO_SUMIDO,
    GATILHO_DA_LISTA,
  ]);
  if (error) throw new Error(error.message);
  const porEmpresa = new Map<string, ClienteDaLista[]>();

  for (const regra of regras ?? []) {
    const org = regra.organization_id;
    try {
      const g = lerGatilhoDeClientes(regra.trigger_event, regra.trigger_config);
      if (!g) continue;
      let clientes = porEmpresa.get(org);
      if (!clientes) {
        clientes = await lerClientes(admin, org, agora);
        porEmpresa.set(org, clientes);
      }

      let filtro = g.filtro;
      let membros: Set<string> | null = null;
      if (regra.trigger_event === GATILHO_DA_LISTA && g.lista_id) {
        const lista = await lerLista(admin, org, g.lista_id);
        // Lista apagada: a automação não pega ninguém.
        if (!lista) continue;
        if (lista.tipo === "manual") membros = new Set(await idsDaLista(admin, org, lista.id));
        else filtro = lista.filtro;
      }

      await comCampanhas(admin, org, clientes, [filtro]);
      const candidatos = clientes.filter(
        (c) => !c.bloqueado && (membros ? membros.has(c.id) : passaNoFiltro(c, filtro, agora)),
      );
      if (candidatos.length === 0) continue;

      const anteriores = new Map<string, Disparo>();
      for (let i = 0; i < candidatos.length; i += 100) {
        const r = await admin
          .from("crm_listas_disparos")
          .select("contact_id, ancora, disparado_em")
          .eq("organization_id", org)
          .eq("regra_id", regra.id)
          .in(
            "contact_id",
            candidatos.slice(i, i + 100).map((c) => c.id),
          );
        if (r.error) throw new Error(r.error.message);
        for (const d of r.data ?? []) {
          anteriores.set(d.contact_id as string, {
            ancora: d.ancora as string,
            em: d.disparado_em as string,
          });
        }
      }

      const sumido = regra.trigger_event === GATILHO_SUMIDO;
      let cota = MAX_POR_RODADA;
      if (g.por_dia) {
        const empresa = await admin
          .from("organizations")
          .select("timezone")
          .eq("id", org)
          .maybeSingle();
        if (empresa.error) throw new Error(empresa.error.message);
        const fuso = (empresa.data?.timezone as string | null) ?? "America/Sao_Paulo";
        const p = partesNoFuso(agora, fuso);
        // Meia-noite de hoje no fuso da empresa: agora menos o que o relógio de parede já andou.
        const virada = new Date(agora.getTime() - (p.hora * 60 + p.minuto) * 60_000);
        const hoje = await admin
          .from("crm_listas_disparos")
          .select("contact_id", { count: "exact", head: true })
          .eq("organization_id", org)
          .eq("regra_id", regra.id)
          .gte("disparado_em", virada.toISOString());
        if (hoje.error) throw new Error(hoje.error.message);
        cota = Math.min(cota, cotaDaHora(g.por_dia, hoje.count ?? 0, p.hora));
      }
      let desta = 0;
      for (const c of candidatos) {
        if (desta >= cota) break;
        const ancora = sumido ? ultimoContato(c) : "";
        if (!deveDisparar(anteriores.get(c.id), ancora, g.repetir_dias, agora)) continue;
        // A marca vem antes do evento: sem ela gravada, a hora seguinte mandaria de novo.
        const marca = await admin.from("crm_listas_disparos").upsert(
          {
            organization_id: org,
            regra_id: regra.id,
            contact_id: c.id,
            ancora,
            disparado_em: agora.toISOString(),
          },
          { onConflict: "regra_id,contact_id" },
        );
        if (marca.error) throw new Error(marca.error.message);
        const evento = await admin.rpc(
          "emit_event" as never,
          {
            p_event_type: regra.trigger_event,
            p_entity_kind: "contact",
            p_entity_id: c.id,
            p_payload: { rule_id: regra.id },
            p_metadata: { actor_kind: "system", source: "cron/lead-time-triggers" },
            p_organization_id: org,
          } as never,
        );
        if (evento.error) throw new Error(evento.error.message);
        desta += 1;
        resumo.emitidos += 1;
      }
    } catch (e) {
      // Uma automação com defeito não para as outras.
      resumo.falhas += 1;
      logger.error("[listas] gatilho de clientes falhou", {
        organization_id: org,
        rule_id: regra.id,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }
  return resumo;
}
