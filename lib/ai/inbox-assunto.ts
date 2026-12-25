/**
 * DE QUEM É O AVISO: o lead (com telefone, oportunidade e etapa), a conexão, o assistente… O aviso
 * gravado só tem uma referência; o nome é buscado na leitura, com a permissão de quem lê.
 *
 * Mesmas regras de `inbox-destino.ts`: recebe EXCLUSIVAMENTE o client autenticado (a RLS decide o
 * que aparece), uma consulta por tabela e nunca uma por aviso, e só procura o que o destino já
 * liberou. Falha aqui não derruba a Central: o aviso sai sem o nome.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { DestinoDoAviso } from "@/lib/ai/inbox-destino";
import { POLITICAS_DE_AVISO } from "@/lib/ai/inbox-destino";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { logger } from "@/lib/logger";
import { phoneForDisplay } from "@/lib/channels/phone-variants";

export interface AssuntoDoAviso {
  /** Igual em todos os avisos do mesmo assunto: é o que os junta numa linha só. */
  chave: string;
  tipo: "pessoa" | "conexao" | "agente" | "fluxo" | "material";
  nome: string;
  telefone: string;
  negocio: { titulo: string; onde: string } | null;
  ficha: { rotulo: string; href: string } | null;
}

interface Aviso {
  kind: string;
  ref_kind: string | null;
  ref_id: string | null;
  destination: DestinoDoAviso;
}

type Linha = Record<string, string | null>;

/** Referências que apontam para uma pessoa: onde está o contato e, se houver, o negócio. */
const DE_PESSOA: Record<string, { tabela: string; colunas: string }> = {
  conversation: { tabela: "conversations", colunas: "id, contact_id" },
  contact: { tabela: "contacts", colunas: "id" },
  cobranca_do_cliente: { tabela: "contacts", colunas: "id" },
  lead: { tabela: "crm_leads", colunas: "id, contact_id" },
  agent_case: { tabela: "agent_cases", colunas: "id, conversation_id, lead_id" },
  appointment: { tabela: "calendar_appointments", colunas: "id, contact_id" },
  followup_enrollment: { tabela: "followup_enrollments", colunas: "id, contact_id" },
  proposal: { tabela: "crm_proposals", colunas: "id, contact_id, lead_id" },
};

/** Referências que têm nome próprio. */
const DE_COISA: Record<string, { tabela: string; colunas: string; tipo: AssuntoDoAviso["tipo"] }> =
  {
    channel_session: {
      tabela: "channel_sessions",
      colunas: "id, display_name, phone_number",
      tipo: "conexao",
    },
    ai_agent: { tabela: "ai_agents", colunas: "id, name", tipo: "agente" },
    followup_flow: { tabela: "followup_flow_pointers", colunas: "id, name", tipo: "fluxo" },
    ai_knowledge_source: { tabela: "ai_knowledge_sources", colunas: "id, name", tipo: "material" },
  };

const unicos = (ids: Array<string | null | undefined>) => [
  ...new Set(ids.filter((id): id is string => Boolean(id))),
];

export async function resolverAssuntosDosAvisos<T extends Aviso>(
  leitor: SupabaseClient,
  organizationId: string,
  itens: T[],
): Promise<Array<T & { assunto: AssuntoDoAviso | null; orientacao: string | null }>> {
  const ler = async (tabela: string, colunas: string, ids: string[]) => {
    if (ids.length === 0) return new Map<string, Linha>();
    const { data, error } = await leitor
      .from(tabela)
      .select(colunas)
      .eq("organization_id", organizationId)
      .in("id", ids);
    if (error) {
      // Só o nome da tabela: nunca o erro cru nem os ids.
      logger.warn("[inbox] assunto do aviso indisponível", { tabela });
      return new Map<string, Linha>();
    }
    return new Map(((data ?? []) as unknown as Linha[]).map((l) => [l.id!, l]));
  };

  const assuntos = await (async () => {
    try {
      return await montar();
    } catch {
      logger.warn("[inbox] assuntos dos avisos indisponíveis", { quantidade: itens.length });
      return new Map<T, AssuntoDoAviso>();
    }
  })();

  return itens.map((item) => ({
    ...item,
    assunto: assuntos.get(item) ?? null,
    orientacao: orientacaoParaQuemAbre(item),
  }));

  async function montar(): Promise<Map<T, AssuntoDoAviso>> {
    const abertos = itens.filter((i) => i.ref_id && i.destination.estado === "disponivel");
    const idsDe = (ref: string) =>
      unicos(abertos.filter((i) => i.ref_kind === ref).map((i) => i.ref_id));
    const lerTodas = async (mapa: Record<string, { tabela: string; colunas: string }>) =>
      new Map(
        await Promise.all(
          Object.entries(mapa).map(
            async ([ref, { tabela, colunas }]) =>
              [ref, await ler(tabela, colunas, idsDe(ref))] as const,
          ),
        ),
      );
    const [pessoas, coisas] = await Promise.all([lerTodas(DE_PESSOA), lerTodas(DE_COISA)]);

    // O caso aponta para a conversa, e é ela que sabe o contato.
    const casos = pessoas.get("agent_case")!;
    const conversas = await ler(
      "conversations",
      "id, contact_id",
      unicos([...casos.values()].map((c) => c.conversation_id)),
    );
    const pontas = new Map<T, { contato: string | null; lead: string | null }>();
    for (const item of abertos) {
      const linha = pessoas.get(item.ref_kind ?? "")?.get(item.ref_id!);
      if (!linha) continue;
      pontas.set(item, {
        contato:
          item.ref_kind === "contact" || item.ref_kind === "cobranca_do_cliente"
            ? linha.id!
            : item.ref_kind === "agent_case"
              ? (conversas.get(linha.conversation_id ?? "")?.contact_id ?? null)
              : (linha.contact_id ?? null),
        lead: item.ref_kind === "lead" ? linha.id! : (linha.lead_id ?? null),
      });
    }

    const idsDeContatos = unicos([...pontas.values()].map((p) => p.contato));
    const COLUNAS_DO_LEAD = "id, title, contact_id, pipeline_id, stage_id";
    const [contatos, leadsCitados, leadsAbertos] = await Promise.all([
      ler("contacts", "id, name, display_name, phone_number", idsDeContatos),
      ler("crm_leads", COLUNAS_DO_LEAD, unicos([...pontas.values()].map((p) => p.lead))),
      (async () => {
        const porContato = new Map<string, Linha>();
        if (idsDeContatos.length === 0) return porContato;
        const { data } = await leitor
          .from("crm_leads")
          .select(COLUNAS_DO_LEAD)
          .eq("organization_id", organizationId)
          .in("contact_id", idsDeContatos)
          .eq("status", "open")
          .order("created_at", { ascending: false });
        for (const l of (data ?? []) as unknown as Linha[])
          if (l.contact_id && !porContato.has(l.contact_id)) porContato.set(l.contact_id, l);
        return porContato;
      })(),
    ]);
    const leadDe = (p: { contato: string | null; lead: string | null }) =>
      leadsCitados.get(p.lead ?? "") ?? leadsAbertos.get(p.contato ?? "") ?? null;
    const leads = [...pontas.values()].map(leadDe);
    const [funis, etapas] = await Promise.all([
      ler("crm_pipelines", "id, name", unicos(leads.map((l) => l?.pipeline_id))),
      ler("crm_stages", "id, name", unicos(leads.map((l) => l?.stage_id))),
    ]);

    const saida = new Map<T, AssuntoDoAviso>();
    for (const [item, ponta] of pontas) {
      const contato = contatos.get(ponta.contato ?? "") ?? null;
      const lead = leadDe(ponta);
      if (!contato && !lead) continue;
      const telefone = phoneForDisplay(contato?.phone_number ?? null);
      const nome =
        nomeDoContato(contato as Parameters<typeof nomeDoContato>[0]) ??
        (telefone || lead?.title?.trim() || "Cliente sem nome");
      saida.set(item, {
        chave: contato ? `pessoa:${contato.id}` : `lead:${lead!.id}`,
        tipo: "pessoa",
        nome,
        telefone,
        negocio: lead
          ? {
              titulo: lead.title?.trim() ?? "",
              onde: [funis.get(lead.pipeline_id ?? ""), etapas.get(lead.stage_id ?? "")]
                .map((l) => l?.name?.trim())
                .filter(Boolean)
                .join(" › "),
            }
          : null,
        ficha: lead
          ? { rotulo: "Abrir ficha do lead", href: `/app/leads/${lead.id}` }
          : { rotulo: "Abrir ficha do contato", href: `/app/contacts/${contato!.id}` },
      });
    }
    for (const item of abertos) {
      const ref = item.ref_kind ?? "";
      const linha = coisas.get(ref)?.get(item.ref_id!);
      if (!linha) continue;
      const telefone = phoneForDisplay(linha.phone_number ?? null);
      const nome = (linha.display_name ?? linha.name ?? "").trim() || telefone;
      if (!nome) continue;
      saida.set(item, {
        chave: `${ref}:${linha.id}`,
        tipo: DE_COISA[ref]!.tipo,
        nome,
        telefone,
        negocio: null,
        ficha: null,
      });
    }
    return saida;
  }
}

/**
 * O que fazer, para quem PODE abrir o destino. As orientações que mandam pedir a outra pessoa
 * ("Peça ao gestor…") são para quem não pode, e essas já vêm no próprio destino.
 */
function orientacaoParaQuemAbre(item: Aviso): string | null {
  if (item.destination.estado !== "disponivel" || !Object.hasOwn(POLITICAS_DE_AVISO, item.kind))
    return null;
  const texto = POLITICAS_DE_AVISO[item.kind as keyof typeof POLITICAS_DE_AVISO].orientacao;
  return item.kind === "other" || texto.startsWith("Peça ") ? null : texto;
}
