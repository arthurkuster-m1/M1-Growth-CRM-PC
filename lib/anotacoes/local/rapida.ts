/** Anotação rápida sem internet: o texto cai no topo da página no aparelho e sobe depois. */
import { blocosDaAnotacaoRapida, inserirNoTopo } from "@/lib/anotacoes/anotacao-rapida";
import { FUSO_PADRAO, fusoValido } from "@/lib/tempo/fusos";

import type { Anotacoes } from "./sessao";

export async function anotarNoAparelho(
  { armazem, sync }: Anotacoes,
  texto: string,
  destino: string | null,
  agora: Date = new Date(),
): Promise<string> {
  const fusoDoAparelho = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const fuso = fusoDoAparelho && fusoValido(fusoDoAparelho) ? fusoDoAparelho : FUSO_PADRAO;
  const novos = blocosDaAnotacaoRapida(texto, agora, fuso);
  if (novos.length === 0) throw new Error("Escreva algo para guardar.");

  const pagina = destino
    ? armazem.obter(destino)
    : armazem.listar().find((p) => p.kind === "inbox");
  if (destino && !pagina) throw new Error("Página não encontrada.");
  if (!pagina) {
    return armazem.criar({
      parentId: null,
      title: "Caixa de entrada",
      icon: "📥",
      kind: "inbox",
      blocks: inserirNoTopo([], novos),
    }).id;
  }
  if (pagina.deleted_at) {
    if (pagina.kind !== "inbox") throw new Error("Essa página está na lixeira.");
    armazem.mudar(pagina.id, { deleted_at: null });
  }
  let atual = await armazem.lerBlocos(pagina.id);
  if (!atual && !pagina.novo) {
    await sync.baixarBlocos(pagina.id).catch(() => false);
    atual = await armazem.lerBlocos(pagina.id);
  }
  if (!atual) {
    // o conteúdo dela nunca veio para o aparelho: a anotação vira uma página própria, sem perder
    return armazem.criar({
      parentId: null,
      title: "Anotação rápida (sem internet)",
      icon: "📝",
      blocks: novos,
    }).id;
  }
  await armazem.salvarBlocos(pagina.id, inserirNoTopo(atual.blocks, novos));
  return pagina.id;
}
