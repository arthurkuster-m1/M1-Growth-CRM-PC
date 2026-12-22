/**
 * INSTAGRAM (conta profissional ligada a uma página do Facebook), pela API oficial da Meta.
 * Permissões do token: `instagram_basic`, `instagram_manage_insights`, `pages_show_list` e
 * `pages_read_engagement` (e `instagram_manage_comments`, para os comentários).
 */
import type { FormatoDaPeca } from "@/lib/conteudo/pecas";
import { baseDaGraphDeAnuncio } from "@/lib/plataformas-de-anuncio/meta/graph-base";

import {
  FalhaDaRede,
  numeroOuNada,
  pedirJson,
  type ContaDaRede,
  type LeitorDaRede,
  type MotivoDaFalha,
  type NumerosDoPost,
  type PostDaRede,
} from "./tipos";

type Linha = Record<string, unknown>;
const POR_PAGINA = 50;
const MAXIMO_DE_PAGINAS = 40;
/** Posts lidos ao mesmo tempo: cada um custa duas chamadas. */
const JUNTOS = 5;
const ID = /^[0-9_]{1,64}$/;

/** O código de erro da Meta → o que aconteceu. */
export function motivoDaMeta(status: number, erro: { code?: unknown }): MotivoDaFalha {
  const codigo = Number(erro.code);
  if (codigo === 190 || codigo === 102 || status === 401) return "chave";
  if ([4, 17, 32, 613, 80002].includes(codigo) || status === 429) return "limite";
  if (codigo === 10 || (codigo >= 200 && codigo < 300) || status === 403) return "permissao";
  return "rede";
}

class ErroDaMeta extends FalhaDaRede {
  constructor(
    motivo: MotivoDaFalha,
    readonly codigo: number,
    detalhe: string,
  ) {
    super(motivo, detalhe);
  }
}

async function pedir(
  segredo: string,
  caminho: string,
  parametros: Record<string, string>,
): Promise<Linha> {
  const url = `${baseDaGraphDeAnuncio()}/${caminho}?${new URLSearchParams(parametros)}`;
  const { status, corpo } = await pedirJson(url, { Authorization: `Bearer ${segredo}` });
  const erro = corpo.error as { code?: unknown; message?: unknown } | undefined;
  if (status >= 400 || erro) {
    throw new ErroDaMeta(
      motivoDaMeta(status, erro ?? {}),
      Number(erro?.code ?? 0),
      String(erro?.message ?? status).slice(0, 300),
    );
  }
  return corpo;
}

const lista = (corpo: Linha): Linha[] => (Array.isArray(corpo.data) ? (corpo.data as Linha[]) : []);
/** O cursor da próxima página, só quando há uma. */
function proxima(corpo: Linha): string | null {
  const p = corpo.paging as { next?: unknown; cursors?: { after?: unknown } } | undefined;
  return p?.next && typeof p.cursors?.after === "string" ? p.cursors.after : null;
}

function formatoDoPost(m: Linha): FormatoDaPeca | null {
  if (m.media_type === "CAROUSEL_ALBUM") return "carrossel";
  if (m.media_product_type === "STORY") return "stories";
  if (m.media_type === "VIDEO") return "video_curto";
  return m.media_type === "IMAGE" ? "imagem" : null;
}

export function lerMidia(m: Linha): PostDaRede | null {
  const data = new Date(String(m.timestamp ?? ""));
  const url = String(m.permalink ?? "");
  // O código do endereço é o que a pessoa cola; sem ele o link nunca acharia o post.
  const codigo = String(m.shortcode ?? /\/(?:p|reel|tv)\/([\w-]+)/.exec(url)?.[1] ?? "");
  if (!ID.test(String(m.id ?? "")) || !codigo || !url || Number.isNaN(data.getTime())) return null;
  return {
    externo_id: String(m.id),
    codigo,
    url,
    legenda: String(m.caption ?? ""),
    formato: formatoDoPost(m),
    publicado_em: data.toISOString(),
  };
}

async function numerosDaMidia(
  segredo: string,
  id: string,
): Promise<{ numeros: NumerosDoPost; falha: MotivoDaFalha | null }> {
  const basico = await pedir(segredo, id, { fields: "like_count,comments_count" });
  const numeros: NumerosDoPost = {
    visualizacoes: null,
    alcance: null,
    curtidas: numeroOuNada(basico.like_count),
    comentarios: numeroOuNada(basico.comments_count),
    compartilhamentos: null,
    salvamentos: null,
  };
  // Post antigo (de antes da conta profissional) não tem estatística, e nem todo tipo aceita todas:
  // tenta o conjunto inteiro, depois o básico, e fica sem elas se a rede recusar.
  for (const metricas of ["views,reach,saved,shares", "reach,saved"]) {
    try {
      const corpo = await pedir(segredo, `${id}/insights`, { metric: metricas });
      for (const m of lista(corpo)) {
        const valor = numeroOuNada((m.values as { value?: unknown }[] | undefined)?.[0]?.value);
        if (m.name === "views") numeros.visualizacoes = valor;
        if (m.name === "reach") numeros.alcance = valor;
        if (m.name === "saved") numeros.salvamentos = valor;
        if (m.name === "shares") numeros.compartilhamentos = valor;
      }
      return { numeros, falha: null };
    } catch (e) {
      if (!(e instanceof ErroDaMeta)) throw e;
      if (e.motivo === "permissao") return { numeros, falha: "permissao" };
      if (e.codigo !== 100) throw e;
    }
  }
  return { numeros, falha: null };
}

export const instagram: LeitorDaRede = {
  async contas(segredo) {
    const contas: ContaDaRede[] = [];
    let depois: string | null = null;
    for (let i = 0; i < 10; i++) {
      const corpo: Linha = await pedir(segredo, "me/accounts", {
        fields: "name,instagram_business_account{id,username}",
        limit: "100",
        ...(depois ? { after: depois } : {}),
      });
      for (const pagina of lista(corpo)) {
        const ig = pagina.instagram_business_account as Linha | undefined;
        if (!ig || !ID.test(String(ig.id ?? ""))) continue;
        contas.push({
          id: String(ig.id),
          nome: ig.username ? `@${String(ig.username)}` : String(pagina.name ?? ig.id),
        });
      }
      depois = proxima(corpo);
      if (!depois) break;
    }
    return contas;
  },

  async listar(segredo, contaId, desde) {
    const posts: PostDaRede[] = [];
    let depois: string | null = null;
    for (let i = 0; i < MAXIMO_DE_PAGINAS; i++) {
      const corpo: Linha = await pedir(segredo, `${contaId}/media`, {
        fields: "id,caption,media_type,media_product_type,permalink,shortcode,timestamp",
        limit: String(POR_PAGINA),
        ...(depois ? { after: depois } : {}),
      });
      const pagina = lista(corpo).flatMap((m) => lerMidia(m) ?? []);
      posts.push(...pagina.filter((p) => new Date(p.publicado_em) >= desde));
      depois = proxima(corpo);
      // Post fixado pode vir fora de ordem: só para quando a página INTEIRA é mais antiga.
      const acabou = pagina.length > 0 && pagina.every((p) => new Date(p.publicado_em) < desde);
      if (!depois || acabou) break;
    }
    return posts;
  },

  async numeros(segredo, ids) {
    const lidos = new Map<string, NumerosDoPost>();
    let falha: MotivoDaFalha | null = null;
    for (let i = 0; i < ids.length; i += JUNTOS) {
      const lote = ids.slice(i, i + JUNTOS);
      const respostas = await Promise.allSettled(lote.map((id) => numerosDaMidia(segredo, id)));
      for (const [j, r] of respostas.entries()) {
        if (r.status === "fulfilled") {
          lidos.set(lote[j]!, r.value.numeros);
          falha ??= r.value.falha;
          continue;
        }
        const erro: unknown = r.reason;
        // Post apagado na rede (código 100) não é falha da conta.
        if (erro instanceof ErroDaMeta && erro.codigo === 100) continue;
        falha = erro instanceof FalhaDaRede ? erro.motivo : "rede";
      }
      if (falha === "chave" || falha === "limite") break;
    }
    return { lidos, falha };
  },
};
