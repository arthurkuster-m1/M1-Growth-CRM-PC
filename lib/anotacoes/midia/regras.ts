/** Regras puras das imagens e arquivos das páginas (testadas sem navegador). */

export const LADO_MAXIMO_DA_IMAGEM = 2000;
export const TAMANHO_MAXIMO_DO_ARQUIVO = 25 * 1024 * 1024;

/** O tamanho da imagem depois de reduzida: o lado maior vira no máximo `maximo`, mantendo a proporção; nunca aumenta. */
export function tamanhoReduzido(largura: number, altura: number, maximo = LADO_MAXIMO_DA_IMAGEM): { largura: number; altura: number } {
  if (!(largura > 0) || !(altura > 0)) return { largura: 0, altura: 0 };
  const fator = Math.min(1, maximo / Math.max(largura, altura));
  return { largura: Math.max(1, Math.round(largura * fator)), altura: Math.max(1, Math.round(altura * fator)) };
}

/** "relatório final (1).PDF" → "relatorio-final-1.pdf": nome seguro para o caminho no armazenamento. */
export function nomeSeguro(nome: string): string {
  const limpo = nome.split(/[\\/]/).pop()!.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const ponto = limpo.lastIndexOf(".");
  const base = (ponto > 0 ? limpo.slice(0, ponto) : limpo).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "arquivo";
  const ext = ponto > 0 ? limpo.slice(ponto + 1).replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return ext ? `${base}.${ext}` : base;
}

export function formatarTamanho(bytes: number): string {
  if (!(bytes >= 0)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0).replace(".", ",")} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0).replace(".", ",")} MB`;
}

export type FormatoDoArquivo = "pdf" | "documento" | "planilha" | "apresentacao" | "compactado" | "imagem" | "texto" | "outro";
export function formatoDoArquivo(nome: string, mime = ""): FormatoDoArquivo {
  const ext = nome.includes(".") ? nome.slice(nome.lastIndexOf(".") + 1).toLowerCase() : "";
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (["doc", "docx", "odt", "rtf", "pages"].includes(ext)) return "documento";
  if (["xls", "xlsx", "ods", "csv", "numbers"].includes(ext)) return "planilha";
  if (["ppt", "pptx", "odp", "key"].includes(ext)) return "apresentacao";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "compactado";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "webp", "svg", "heic"].includes(ext)) return "imagem";
  if (["txt", "md", "json", "xml", "log"].includes(ext) || mime.startsWith("text/")) return "texto";
  return "outro";
}

/** Imagem que o editor mostra como imagem (SVG fica como arquivo: pode trazer script). */
export const ehImagemDeNota = (tipo: string, nome = "") => /^image\/(png|jpe?g|webp|gif|avif|heic|heif)$/i.test(tipo) || (!tipo && /\.(png|jpe?g|webp|gif|avif|heic)$/i.test(nome));

export const ehEnderecoDeImagem = (v: unknown): v is string => typeof v === "string" && /^https?:\/\/\S+$/i.test(v) && v.length <= 2000;

export type Alinhamento = "esq" | "centro" | "dir";
export const ALINHAMENTOS: readonly Alinhamento[] = ["esq", "centro", "dir"];
export const limitarLargura = (pct: number): number => Math.min(100, Math.max(10, Math.round(Number.isFinite(pct) ? pct : 100)));

/** Um nome gerado pelo servidor: `<uuid>-<nome-seguro>`. */
export const NOME_DE_ARQUIVO_DE_NOTA =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[a-z0-9-]{1,60}(?:\.[a-z0-9]{1,8})?$/;

/** O tipo com que uma IMAGEM é entregue para a tela; o que não está aqui só sai como download. */
export const TIPO_DA_IMAGEM: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  heic: "image/heic",
  heif: "image/heif",
};
