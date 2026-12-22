import { arquivoDaPeca, nomeDoArquivo, type ContextoDaPeca } from "@/lib/conteudo/arquivo-para-ia";
import type { Peca } from "@/lib/conteudo/pecas";

function baixar(conteudo: BlobPart, tipo: string, nome: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Uma peça baixa o `.md` direto; várias vêm num `.zip`, com um arquivo para cada. */
export async function baixarArquivos(
  itens: ReadonlyArray<{ peca: Peca; contexto: ContextoDaPeca }>,
) {
  const [unico] = itens;
  if (!unico) return;
  if (itens.length === 1) {
    const texto = arquivoDaPeca(unico.peca, unico.contexto);
    return baixar(texto, "text/markdown;charset=utf-8", nomeDoArquivo(unico.peca));
  }
  const { strToU8, zipSync } = await import("fflate");
  const arquivos = Object.fromEntries(
    itens.map((i) => [nomeDoArquivo(i.peca), strToU8(arquivoDaPeca(i.peca, i.contexto))]),
  );
  const zip = zipSync(arquivos);
  baixar(new Uint8Array(zip), "application/zip", `pecas-para-ia-${itens.length}.zip`);
}
