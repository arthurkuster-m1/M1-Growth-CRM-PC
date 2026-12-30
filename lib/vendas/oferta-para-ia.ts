/** O que a oferta PUBLICADA diz, em texto corrido, para a IA de Vendas. Server-only. */
import { lerPublicado, ofertaDoDocumento } from "@/lib/marketing/blocos-no-documento";
import { lerChaveDePagina } from "@/lib/marketing/modulos";
import type { createAdminClient } from "@/lib/supabase/admin";

import type { OQueSeVende } from "./simulacao";

/** `null` = não é uma oferta publicada desta empresa. `detalhes` vazio = a página não tem o bloco Oferta. */
export async function lerOfertaParaIa(
  db: ReturnType<typeof createAdminClient>,
  org: string,
  chave: string,
): Promise<OQueSeVende | null> {
  if (lerChaveDePagina(chave)?.tipo !== "oferta") return null;
  const { data, error } = await db
    .from("marketing_pages")
    .select("title, published_blocks")
    .eq("organization_id", org)
    .eq("module_key", chave)
    .not("published_blocks", "is", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const o = ofertaDoDocumento(lerPublicado(data.published_blocks));
  const linhas: [string, string][] = o
    ? [
        ["Resumo", o.resumo],
        ["Promessa", o.promessa],
        ["Para quem é", o.paraQuem],
        ["Para quem não é", o.naoEParaQuem],
        ["Inclui", o.inclui.join("; ")],
        ["Não inclui", o.naoInclui.join("; ")],
        ["Entregas", o.entregaveis.map((e) => e.nome).join("; ")],
        ["Bônus", o.bonus.map((b) => b.nome).join("; ")],
        ["Prazo", o.prazo],
        [
          "Preço",
          [o.preco.valor, o.preco.setup && `valor inicial ${o.preco.setup}`, o.preco.condicoes]
            .filter(Boolean)
            .join(". "),
        ],
        ["Garantia", o.garantia],
        ["O que custa não resolver", o.custoDaInacao],
        ["Perguntas comuns", o.faq.map((f) => `${f.pergunta} ${f.resposta}`).join(" | ")],
        ["Nunca prometer", o.nuncaPrometer.join("; ")],
      ]
    : [];
  return {
    nome: String(data.title ?? "").trim() || "Oferta da empresa",
    detalhes: linhas
      .filter(([, v]) => v.trim())
      .map(([r, v]) => `${r}: ${v}`)
      .join("\n"),
  };
}
