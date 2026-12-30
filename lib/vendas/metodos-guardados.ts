/**
 * As lições e as técnicas que a agência editou, no servidor. Moram em `plataforma_guia_prompts` (0739), a tabela dos
 * textos que a agência escreve para a instalação inteira, com o id `vendas-…` e o conteúdo em JSON; por isso não há
 * empresa no filtro. Quem não foi editada segue o texto do app.
 */
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { createAdminClient } from "@/lib/supabase/admin";

import { LICOES, lerTextoDaLicao, type TextoDaLicao } from "./metodos";
import { TECNICAS, lerTextoDaTecnica, type TextoDaTecnica } from "./tecnicas";

const IDS_DAS_TECNICAS = new Set(TECNICAS.map((t) => t.id));

export async function lerLicoesEditadas(): Promise<{
  disponivel: boolean;
  editadas: Record<string, TextoDaLicao>;
  tecnicasEditadas: Record<string, TextoDaTecnica>;
}> {
  const { data, error } = await createAdminClient()
    .from("plataforma_guia_prompts")
    .select("id,texto")
    .in("id", [...LICOES.map((l) => l.id), ...IDS_DAS_TECNICAS]);
  if (error) {
    if (faltaMigrationDoGuia(error))
      return { disponivel: false, editadas: {}, tecnicasEditadas: {} };
    throw new Error(error.message);
  }
  const editadas: Record<string, TextoDaLicao> = {};
  const tecnicasEditadas: Record<string, TextoDaTecnica> = {};
  for (const l of (data ?? []) as { id: string; texto: string }[]) {
    if (IDS_DAS_TECNICAS.has(l.id)) {
      const lida = lerTextoDaTecnica(l.texto);
      if (lida) tecnicasEditadas[l.id] = lida;
    } else {
      const lida = lerTextoDaLicao(l.texto);
      if (lida) editadas[l.id] = lida;
    }
  }
  return { disponivel: true, editadas, tecnicasEditadas };
}
