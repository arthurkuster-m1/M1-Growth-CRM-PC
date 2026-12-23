/** `{{etapa}}`, `{{passos.x.texto}}`...: o que os textos de um passo podem citar além das colunas do lead. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerFoto } from "@/lib/automation/foto-do-lead";
import { renderTemplate } from "@/lib/automation/template";
import { saidasPorPasso, type FotoDoLead, type SaidaDoPasso } from "@/lib/automation/variaveis";
import { logger } from "@/lib/logger";

export interface DadosDoFluxo {
  foto?: FotoDoLead | null;
  passos?: Readonly<Record<string, SaidaDoPasso>>;
}

/** `criarTarefaInterna` resolve estas duas com a regra dela (nome vazio vira uma palavra, nunca um buraco). */
const DA_TAREFA = new Set(["lead.title", "contact.name"]);

/** As variáveis do título de uma tarefa. Todas vazias: fica o texto cru, melhor que uma tarefa sem título. */
export function tituloComVariaveis(titulo: string, dados: Record<string, unknown>): string {
  const pronto = titulo.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (marca, chave: string) =>
    DA_TAREFA.has(chave) ? marca : renderTemplate(marca, dados),
  );
  return pronto.trim() || titulo;
}

export async function dadosDoFluxo(
  admin: SupabaseClient,
  de: {
    organization_id: string;
    enrollment_id: string;
    contactId: string | null;
    leadId: string | null;
    /** Já se sabe (teste de um passo). Ausente = lê do histórico da inscrição. */
    passos?: Readonly<Record<string, SaidaDoPasso>>;
  },
): Promise<DadosDoFluxo> {
  try {
    const foto = await lerFoto(admin, de.organization_id, de);
    if (de.passos) return { foto, passos: de.passos };
    const { data, error } = await admin
      .from("followup_enrollment_events")
      .select("node_id, event_type, payload")
      .eq("organization_id", de.organization_id)
      .eq("enrollment_id", de.enrollment_id)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return { foto, passos: saidasPorPasso(data ?? []) };
  } catch (e) {
    // Variável sem valor sai em branco, como qualquer dado que o lead não tem: não segura a ação.
    logger.warn("automacao_sem_variaveis", {
      organization_id: de.organization_id,
      enrollment_id: de.enrollment_id,
      error: e instanceof Error ? e.message : String(e),
    });
    return {};
  }
}
