/**
 * YOUTUBE, pela Data API v3 só com uma chave de API: tudo o que se lê aqui é público, então o dono
 * do canal não precisa entrar com a conta dele. Alcance, compartilhamentos e salvamentos não são
 * públicos: ficam sem número.
 */
import {
  FalhaDaRede,
  numeroOuNada,
  pedirJson,
  type LeitorDaRede,
  type MotivoDaFalha,
  type NumerosDoPost,
  type PostDaRede,
} from "./tipos";

type Linha = Record<string, unknown>;
const BASE = "https://youtube.googleapis.com/youtube/v3";
const POR_CHAMADA = 50;
const MAXIMO_DE_PAGINAS = 40;
/** O YouTube não diz o que é Short: até 3 minutos conta como vídeo curto. */
const SEGUNDOS_DO_CURTO = 180;

export function motivoDoGoogle(status: number, corpo: Linha): MotivoDaFalha {
  const erro = corpo.error as
    { message?: unknown; errors?: { reason?: unknown }[]; status?: unknown } | undefined;
  const razao = String(erro?.errors?.[0]?.reason ?? "");
  if (/quota|rateLimit/i.test(razao) || status === 429) return "limite";
  if (status === 401 || /api key not valid|api key expired/i.test(String(erro?.message ?? "")))
    return "chave";
  return status === 403 ? "permissao" : "rede";
}

async function pedir(
  segredo: string,
  recurso: string,
  parametros: Record<string, string>,
): Promise<Linha> {
  const { status, corpo } = await pedirJson(
    `${BASE}/${recurso}?${new URLSearchParams(parametros)}`,
    { "X-Goog-Api-Key": segredo },
  );
  if (status >= 400) {
    const erro = corpo.error as { message?: unknown } | undefined;
    throw new FalhaDaRede(
      motivoDoGoogle(status, corpo),
      String(erro?.message ?? status).slice(0, 300),
    );
  }
  return corpo;
}
const itens = (corpo: Linha): Linha[] =>
  Array.isArray(corpo.items) ? (corpo.items as Linha[]) : [];

/** "https://youtube.com/@canal/videos", "@canal", "canal" ou o ID do canal. */
export function lerCanal(busca: string): { id: string } | { forHandle: string } | null {
  const texto = busca.trim();
  const id = /(?:^|\/channel\/)(UC[\w-]{22})(?:$|[/?#])/.exec(texto)?.[1];
  if (id) return { id };
  const arroba = /@([\p{L}\p{N}._·-]{2,60})/u.exec(texto)?.[1];
  if (arroba) return { forHandle: `@${arroba}` };
  return /^[\p{L}\p{N}._-]{3,60}$/u.test(texto) ? { forHandle: `@${texto}` } : null;
}

/** "PT1H2M3S" em segundos. */
export function segundosDaDuracao(iso: string): number | null {
  const p = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso);
  if (!p) return null;
  const [d, h, m, s] = p.slice(1).map((x) => Number(x ?? 0));
  return d! * 86_400 + h! * 3600 + m! * 60 + s!;
}

export function lerVideo(v: Linha): PostDaRede | null {
  const s = (v.snippet ?? {}) as Linha;
  const data = new Date(String(s.publishedAt ?? ""));
  const id = String(v.id ?? "");
  // Estreia ou live marcada ainda não é post publicado.
  if (!/^[\w-]{11}$/.test(id) || Number.isNaN(data.getTime())) return null;
  if (s.liveBroadcastContent === "upcoming") return null;
  const segundos = segundosDaDuracao(String((v.contentDetails as Linha)?.duration ?? ""));
  return {
    externo_id: id,
    codigo: id,
    url: `https://www.youtube.com/watch?v=${id}`,
    legenda: [s.title, s.description].filter(Boolean).join("\n\n"),
    formato: segundos !== null && segundos <= SEGUNDOS_DO_CURTO ? "video_curto" : "video_longo",
    publicado_em: data.toISOString(),
  };
}

export const youtube: LeitorDaRede = {
  async contas(segredo, busca) {
    const canal = lerCanal(busca);
    if (!canal) return [];
    const corpo = await pedir(segredo, "channels", { part: "snippet", ...canal });
    return itens(corpo).map((c) => ({
      id: String(c.id),
      nome: String((c.snippet as Linha | undefined)?.title ?? c.id),
    }));
  },

  async listar(segredo, contaId, desde) {
    const ids: string[] = [];
    let pagina = "";
    for (let i = 0; i < MAXIMO_DE_PAGINAS; i++) {
      const corpo = await pedir(segredo, "playlistItems", {
        part: "contentDetails",
        // Os envios de um canal são a lista "UU" de mesmo final que o ID dele ("UC…").
        playlistId: contaId.replace(/^UC/, "UU"),
        maxResults: String(POR_CHAMADA),
        ...(pagina ? { pageToken: pagina } : {}),
      });
      const videos = itens(corpo).map((x) => (x.contentDetails ?? {}) as Linha);
      const novos = videos.filter((v) => new Date(String(v.videoPublishedAt ?? "")) >= desde);
      ids.push(...novos.map((v) => String(v.videoId)));
      pagina = String(corpo.nextPageToken ?? "");
      if (!pagina || (videos.length > 0 && novos.length === 0)) break;
    }
    const posts: PostDaRede[] = [];
    for (let i = 0; i < ids.length; i += POR_CHAMADA) {
      const corpo = await pedir(segredo, "videos", {
        part: "snippet,contentDetails",
        id: ids.slice(i, i + POR_CHAMADA).join(","),
      });
      posts.push(...itens(corpo).flatMap((v) => lerVideo(v) ?? []));
    }
    return posts;
  },

  async numeros(segredo, ids) {
    const lidos = new Map<string, NumerosDoPost>();
    try {
      for (let i = 0; i < ids.length; i += POR_CHAMADA) {
        const corpo = await pedir(segredo, "videos", {
          part: "statistics",
          id: ids.slice(i, i + POR_CHAMADA).join(","),
        });
        for (const v of itens(corpo)) {
          const e = (v.statistics ?? {}) as Linha;
          lidos.set(String(v.id), {
            visualizacoes: numeroOuNada(e.viewCount),
            alcance: null,
            curtidas: numeroOuNada(e.likeCount),
            comentarios: numeroOuNada(e.commentCount),
            compartilhamentos: null,
            salvamentos: null,
          });
        }
      }
      return { lidos, falha: null };
    } catch (e) {
      return { lidos, falha: e instanceof FalhaDaRede ? e.motivo : "rede" };
    }
  },
};
