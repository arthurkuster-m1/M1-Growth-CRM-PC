/** Links nas anotações: reconhecer um link sozinho numa linha e, no YouTube, achar o vídeo e a miniatura (sem rede). Contas puras. */

const SO_UM_LINK = /^https?:\/\/[^\s<>"]+$/i;

/** O endereço, se a linha inteira for um link (e só ele). */
export function linkDaLinha(linha: string): string | null {
  const t = linha.trim();
  return t.length <= 2000 && SO_UM_LINK.test(t) ? t : null;
}

const ID_DO_YOUTUBE = /^[A-Za-z0-9_-]{11}$/;
/** O id do vídeo (vídeo normal, Shorts, ao vivo, youtu.be, embed); null se não for do YouTube. */
export function youtubeId(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, tipo, resto] = u.pathname.split("/");
    id = tipo === "watch" ? u.searchParams.get("v") : tipo === "shorts" || tipo === "live" || tipo === "embed" || tipo === "v" ? resto ?? null : null;
  }
  return id && ID_DO_YOUTUBE.test(id) ? id : null;
}

export const miniaturaDoYoutube = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** "youtube.com", "g1.globo.com"… (sem "www."). */
export function siteDoLink(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}
export const ehHttp = (s: unknown): s is string => typeof s === "string" && /^https?:\/\/\S+$/i.test(s) && s.length <= 2000;

/** O que se sabe de um link sem ir à rede: YouTube ganha miniatura e nome do site. */
export function dadosDoLink(url: string): { site: string; miniatura: string } {
  const id = youtubeId(url);
  return { site: id ? "YouTube" : siteDoLink(url), miniatura: id ? miniaturaDoYoutube(id) : "" };
}

/** Título e canal de um vídeo do YouTube (oEmbed público). Null se não deu (sem internet, bloqueio, vídeo privado). */
export async function buscarTituloDoYoutube(url: string, sinal?: AbortSignal): Promise<{ titulo: string; autor: string } | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { signal: sinal });
    if (!r.ok) return null;
    const j = (await r.json()) as { title?: unknown; author_name?: unknown };
    return typeof j.title === "string" && j.title ? { titulo: j.title.slice(0, 300), autor: typeof j.author_name === "string" ? j.author_name.slice(0, 120) : "" } : null;
  } catch { return null; }
}

/** O que foi colado: se TODAS as linhas são links de vídeo do YouTube, devolve os links (cada um vira cartão); senão null (cola normal). */
export function linksDeVideoColados(texto: string): string[] | null {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (linhas.length === 0 || linhas.length > 20) return null;
  const links = linhas.map(linkDaLinha);
  return links.every((l): l is string => l !== null && youtubeId(l) !== null) ? (links as string[]) : null;
}

/** Título da página de um link: YouTube pelo oEmbed; outros sites pelo <title>/og:title, quando o site deixa o navegador ler (muitos não deixam). Null se não deu. */
export async function buscarTituloDaPagina(url: string, sinal?: AbortSignal): Promise<string | null> {
  if (youtubeId(url)) return (await buscarTituloDoYoutube(url, sinal))?.titulo ?? null;
  if (!/^https?:/i.test(url)) return null;
  try {
    const r = await fetch(url, { signal: sinal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!r.ok) return null;
    const html = (await r.text()).slice(0, 200000);
    const og = /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html) ?? /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:title["']/i.exec(html);
    const t = og?.[1] ?? /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1];
    const limpo = t?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
    return limpo ? limpo.slice(0, 200) : null;
  } catch { return null; }
}
