/** Reduz a foto no aparelho antes de subir: lado maior de 2000 px, WebP (ou JPEG) com boa qualidade. GIF animado fica como veio. */
import { ehImagemDeNota, tamanhoReduzido } from "./regras";

export interface ImagemPronta { blob: Blob; tipo: string; nome: string; largura: number; altura: number }

const comoBlob = (c: HTMLCanvasElement, tipo: string, q: number) => new Promise<Blob | null>((ok) => c.toBlob((b) => ok(b), tipo, q));

export async function prepararImagem(arquivo: File): Promise<ImagemPronta> {
  const original = { blob: arquivo as Blob, tipo: arquivo.type || "application/octet-stream", nome: arquivo.name || "imagem", largura: 0, altura: 0 };
  if (!ehImagemDeNota(arquivo.type, arquivo.name)) return original;
  try {
    const bmp = await createImageBitmap(arquivo);
    const { largura, altura } = tamanhoReduzido(bmp.width, bmp.height);
    const animada = /gif/i.test(arquivo.type);
    if (animada) { bmp.close(); return { ...original, largura: bmp.width, altura: bmp.height }; }
    const tela = document.createElement("canvas");
    tela.width = largura; tela.height = altura;
    const ctx = tela.getContext("2d");
    if (!ctx) { bmp.close(); return { ...original, largura: bmp.width, altura: bmp.height }; }
    ctx.drawImage(bmp, 0, 0, largura, altura);
    const reduziu = largura < bmp.width;
    bmp.close();
    let saida = await comoBlob(tela, "image/webp", 0.86);
    if (!saida || saida.type !== "image/webp") saida = await comoBlob(tela, "image/jpeg", 0.86);
    // se nada foi reduzido e o resultado ficou maior que o original, o original é melhor
    if (!saida || (!reduziu && saida.size >= arquivo.size)) return { ...original, largura, altura };
    const ext = saida.type === "image/webp" ? "webp" : "jpg";
    return { blob: saida, tipo: saida.type, nome: arquivo.name.replace(/\.[^.]+$/, "") + "." + ext, largura, altura };
  } catch {
    return original;   // formato que o navegador não abre (ex.: HEIC): sobe como veio
  }
}
