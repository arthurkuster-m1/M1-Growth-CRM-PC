/**
 * As lições e as técnicas que a agência editou, no servidor. Moram em `plataforma_guia_prompts` (0739), a tabela dos
 * textos que a agência escreve para a instalação inteira, com o id `vendas-…` e o conteúdo em JSON; por isso não há
 * empresa no filtro. Quem não foi editada segue o texto do app. As técnicas que a agência criou têm o id
 * `vendas-tecnica-nova-<uuid>` e só existem aqui.
 */
import { faltaMigrationDoGuia } from "@/lib/guia/guardado";
import { createAdminClient } from "@/lib/supabase/admin";

import { LICOES, lerTextoDaLicao, type TextoDaLicao } from "./metodos";
import {
  ID_DE_TECNICA_NOVA,
  TECNICAS,
  lerTecnicaNova,
  lerTextoDaTecnica,
  type Tecnica,
  type TextoDaTecnica,
} from "./tecnicas";

const IDS_DAS_LICOES = new Set(LICOES.map((l) => l.id));
const IDS_DAS_TECNICAS = new Set(TECNICAS.map((t) => t.id));

export async function lerLicoesEditadas(): Promise<{
  disponivel: boolean;
  editadas: Record<string, TextoDaLicao>;
  tecnicasEditadas: Record<string, TextoDaTecnica>;
  tecnicasNovas: Tecnica[];
}> {
  const { data, error } = await createAdminClient()
    .from("plataforma_guia_prompts")
    .select("id,texto")
    .like("id", "vendas-%")
    .order("id");
  if (error) {
    if (faltaMigrationDoGuia(error))
      return { disponivel: false, editadas: {}, tecnicasEditadas: {}, tecnicasNovas: [] };
    throw new Error(error.message);
  }
  const editadas: Record<string, TextoDaLicao> = {};
  const tecnicasEditadas: Record<string, TextoDaTecnica> = {};
  const tecnicasNovas: Tecnica[] = [];
  for (const l of (data ?? []) as { id: string; texto: string }[]) {
    if (IDS_DAS_TECNICAS.has(l.id)) {
      const lida = lerTextoDaTecnica(l.texto);
      if (lida) tecnicasEditadas[l.id] = lida;
    } else if (ID_DE_TECNICA_NOVA.test(l.id)) {
      const lida = lerTecnicaNova(l.texto);
      if (lida) tecnicasNovas.push({ id: l.id, ...lida });
    } else if (IDS_DAS_LICOES.has(l.id)) {
      const lida = lerTextoDaLicao(l.texto);
      if (lida) editadas[l.id] = lida;
    }
  }
  return { disponivel: true, editadas, tecnicasEditadas, tecnicasNovas };
}
