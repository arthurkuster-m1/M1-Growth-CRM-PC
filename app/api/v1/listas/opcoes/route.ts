/** GET /api/v1/listas/opcoes — o que se pode escolher nas regras de uma lista. Gerente em diante. */
import { foiExcluido } from "@/lib/agenda/tipo-excluido";
import { ok } from "@/lib/api/wrappers";
import { falhaDasListas, portaDasListas } from "@/lib/listas/api";
import { ler, lerNomes } from "@/lib/listas/dados";

export const dynamic = "force-dynamic";

type Opcao = [string, string];

export async function GET(): Promise<Response> {
  const porta = await portaDasListas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;

  const tabela = (nome: string, colunas: string) => ler(db, org, nome, colunas, "id", null);
  const pares = (linhas: Array<Record<string, unknown>>, id = "id", rotulo = "name"): Opcao[] =>
    linhas.filter((l) => l[id]).map((l) => [String(l[id]), String(l[rotulo] || l[id])] as Opcao);
  const unicos = (opcoes: Opcao[]): Opcao[] =>
    [...new Map(opcoes).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  const distintos = (linhas: Array<Record<string, unknown>>, c: string): Opcao[] =>
    unicos(
      pares(
        linhas.filter((l) => l[c]),
        c,
        c,
      ),
    );

  try {
    const [
      nomes,
      contatos,
      leads,
      anunciosVistos,
      criativos,
      landings,
      tipos,
      itens,
      parcelas,
      listas,
    ] = await Promise.all([
      lerNomes(db, org),
      tabela("contacts", "tags, source, source_metadata, custom_fields"),
      tabela("crm_leads", "source_metadata, nome_da_venda"),
      tabela("ad_hierarchy_cache", "ad_id, ad_name"),
      tabela("demand_campaign_creatives", "id, name, ad_id, ad_name"),
      tabela("demand_campaign_landing_pages", "id, name"),
      tabela("calendar_event_types", "id, name, slug"),
      tabela("crm_sale_items", "product_name"),
      tabela("crm_sale_payments", "forma"),
      tabela("crm_listas", "id, nome, tipo"),
    ]);
    const pipelines = await tabela("crm_pipelines", "settings");

    const idsDeAnuncio = [...contatos, ...leads]
      .map((l) => (l.source_metadata as { ad_id?: unknown } | null)?.ad_id)
      .filter((v): v is string => typeof v === "string" && v !== "");
    // Os vistos nos clientes, mais os cadastrados nos criativos; o nome vem do cache da Meta.
    const anuncios = unicos([
      ...idsDeAnuncio.map((id) => [id, `Anúncio ${id}`] as Opcao),
      ...pares(criativos, "ad_id", "ad_name"),
      ...pares(anunciosVistos, "ad_id", "ad_name"),
    ]);

    const campos = unicos([
      ...contatos.flatMap((c) =>
        Object.keys((c.custom_fields as object | null) ?? {}).map((k) => [k, k] as Opcao),
      ),
      ...pipelines.flatMap((p) => {
        const f = (p.settings as { fields?: unknown } | null)?.fields;
        return Array.isArray(f) ? pares(f as Array<Record<string, unknown>>, "key", "label") : [];
      }),
    ]);

    const opcoes: Record<string, Opcao[]> = {
      tags: unicos(
        contatos.flatMap((c) => ((c.tags as string[] | null) ?? []).map((t) => [t, t] as Opcao)),
      ),
      origens: distintos(contatos, "source"),
      anuncios,
      criativos: unicos(pares(criativos)),
      landings: unicos(pares(landings)),
      campanhas: unicos([...nomes.campanhas]),
      tipos: unicos(pares(tipos.filter((t) => !foiExcluido(t.slug as string | null)))),
      membros: unicos([...nomes.membros]),
      produtos: unicos([...distintos(itens, "product_name"), ...distintos(leads, "nome_da_venda")]),
      formas: distintos(parcelas, "forma"),
      listas: unicos(
        pares(
          listas.filter((l) => l.tipo === "manual"),
          "id",
          "nome",
        ),
      ),
      funis: unicos([...nomes.funis]),
      etapas: [...nomes.etapas].map(([id, e]) => [
        id,
        `${nomes.funis.get(e.funil) ?? "Funil"} › ${e.nome}`,
      ]),
      situacoes: [
        ["open", "Aberto"],
        ["won", "Ganho"],
        ["lost", "Perdido"],
      ],
      campos,
    };
    return ok(opcoes, { requestId });
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}
