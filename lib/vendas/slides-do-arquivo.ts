"use client";

/**
 * DO ARQUIVO AOS SLIDES, no aparelho de quem envia: cada página do PDF (ou cada imagem) vira uma imagem do tamanho da
 * tela. O PDF não sobe, então o tamanho dele não importa.
 */
import { LIMITE_DE_SLIDES } from "./apresentacao";

const LADO_MAIOR = 1920;

/** Mensagem pronta para a tela. */
export class ErroDosSlides extends Error {}

const tela = (largura: number, altura: number) => {
  const c = document.createElement("canvas");
  c.width = Math.round(largura);
  c.height = Math.round(altura);
  return c;
};

async function comoArquivo(c: HTMLCanvasElement, numero: number): Promise<File> {
  const blob = (tipo: string) =>
    new Promise<Blob | null>((pronto) => c.toBlob((b) => pronto(b), tipo, 0.88));
  let b = await blob("image/webp");
  // O Safari não escreve WebP: devolve PNG, bem maior.
  if (b?.type !== "image/webp") b = await blob("image/jpeg");
  if (!b) throw new ErroDosSlides(`Não consegui preparar o slide ${numero}.`);
  const fim = b.type === "image/webp" ? "webp" : "jpg";
  return new File([b], `slide-${String(numero).padStart(3, "0")}.${fim}`, { type: b.type });
}

async function doPdf(arquivo: File, aoTerSlide: (total: number, f: File) => Promise<void>) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const aberto = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) });
  try {
    const pdf = await aberto.promise.catch((e: { name?: string }) => {
      throw new ErroDosSlides(
        e?.name === "PasswordException"
          ? "Este PDF tem senha. Baixe de novo sem senha."
          : "Não consegui abrir este PDF. Baixe de novo no Canva e tente outra vez.",
      );
    });
    conferirTotal(pdf.numPages);
    for (let n = 1; n <= pdf.numPages; n++) {
      const pagina = await pdf.getPage(n);
      const real = pagina.getViewport({ scale: 1 });
      const viewport = pagina.getViewport({
        scale: LADO_MAIOR / Math.max(real.width, real.height),
      });
      const canvas = tela(viewport.width, viewport.height);
      // `print`: o desenho de tela para quando a pessoa troca de aba, e o envio ficaria parado.
      await pagina.render({ canvas, viewport, intent: "print" }).promise;
      await aoTerSlide(pdf.numPages, await comoArquivo(canvas, n));
      pagina.cleanup();
    }
  } finally {
    await aberto.destroy();
  }
}

async function dasImagens(arquivos: File[], aoTerSlide: (total: number, f: File) => Promise<void>) {
  for (const [i, f] of arquivos.entries()) {
    const img = await createImageBitmap(f).catch(() => {
      throw new ErroDosSlides(`Não consegui abrir “${f.name}”.`);
    });
    const escala = Math.min(1, LADO_MAIOR / Math.max(img.width, img.height));
    const canvas = tela(img.width * escala, img.height * escala);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    await aoTerSlide(arquivos.length, await comoArquivo(canvas, i + 1));
  }
}

function conferirTotal(total: number) {
  if (total > LIMITE_DE_SLIDES)
    throw new ErroDosSlides(`São ${total} slides, e o limite é ${LIMITE_DE_SLIDES}.`);
}

/** Um PDF, ou várias imagens na ordem do nome ("2" antes de "10", como o Canva numera). */
export async function slidesDoArquivo(
  escolhidos: File[],
  aoTerSlide: (total: number, f: File) => Promise<void>,
): Promise<void> {
  const ehPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
  if (escolhidos.length === 1 && ehPdf(escolhidos[0]!)) return doPdf(escolhidos[0]!, aoTerSlide);
  if (escolhidos.length === 0 || !escolhidos.every((f) => f.type.startsWith("image/")))
    throw new ErroDosSlides("Escolha um PDF, ou as imagens dos slides.");
  conferirTotal(escolhidos.length);
  const emOrdem = [...escolhidos].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { numeric: true }),
  );
  return dasImagens(emOrdem, aoTerSlide);
}
