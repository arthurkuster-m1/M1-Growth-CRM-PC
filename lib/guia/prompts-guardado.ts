/**
 * Os prompts que a agência editou (`plataforma_guia_prompts`, 0739), no servidor. Valem para a
 * instalação inteira, então não há empresa no filtro. Quem não foi editado segue o texto padrão.
 */
import { createAdminClient } from "@/lib/supabase/admin";

import { faltaMigrationDoGuia } from "./guardado";
import { promptPorId, type PromptsEditados } from "./prompts";

export const SEM_PROMPTS =
  "O banco ainda não recebeu a atualização dos prompts (migration 0739). Peça para aplicá-la na VPS.";

/** `disponivel: false` quando falta a migration: os prompts padrão seguem valendo. */
export async function lerPromptsEditados(): Promise<{
  disponivel: boolean;
  editados: PromptsEditados;
}> {
  const { data, error } = await createAdminClient()
    .from("plataforma_guia_prompts")
    .select("id,texto");
  if (error) {
    if (faltaMigrationDoGuia(error)) return { disponivel: false, editados: {} };
    throw new Error(`Não foi possível ler os prompts: ${error.message}`);
  }
  const linhas = (data ?? []) as { id: string; texto: string }[];
  return {
    disponivel: true,
    // Um prompt que saiu do app não volta por aqui.
    editados: Object.fromEntries(
      linhas.filter((l) => promptPorId(l.id)).map((l) => [l.id, l.texto]),
    ),
  };
}
