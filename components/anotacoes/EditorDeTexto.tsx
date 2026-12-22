"use client";

import { useMemo } from "react";

import type { ControleDoEditor } from "@/components/anotacoes/EditorDeNotas";
import { EditorDeNotasCarregavel } from "@/components/anotacoes/EditorDeNotasCarregavel";
import { EnderecoDasImagens } from "@/components/marketing/EnderecoDasImagens";
import type { Documento } from "@/lib/anotacoes/documento";
import type { LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";

const nada = () => undefined;
const semSubpagina = () => Promise.resolve(null);

/**
 * O EDITOR DE ANOTAÇÕES fora das Anotações (o roteiro de uma peça, a página de um compromisso): os
 * mesmos blocos e o mesmo jeito de escrever, sem subpáginas nem menções. O `inicial` é lido UMA vez:
 * para trocar o conteúdo por fora, mude a `key` ou use `aoControle`.
 */
export function EditorDeTexto({
  inicial,
  editavel,
  aoMudar = nada,
  lugar,
  envioDasImagens = "/api/v1/marketing/imagens",
  comAnotacao,
  soTexto,
  aoControle,
}: {
  inicial: Documento;
  editavel: boolean;
  aoMudar?: (documento: Documento) => void;
  lugar: LugarDosArquivos;
  /** As imagens de dentro dos blocos do CRM (oferta, antes e depois…) têm envio próprio. */
  envioDasImagens?: string;
  comAnotacao?: boolean;
  /** Sem os ícones de selecionar e localizar no canto: o texto usa a largura toda. */
  soTexto?: boolean;
  aoControle?: (controle: ControleDoEditor) => void;
}) {
  const imagens = useMemo(
    () => ({ envio: envioDasImagens, base: lugar.baseDasImagens }),
    [envioDasImagens, lugar.baseDasImagens],
  );
  return (
    <EnderecoDasImagens.Provider value={imagens}>
      <EditorDeNotasCarregavel
        inicial={inicial}
        editavel={editavel}
        paginas={[]}
        paginaId=""
        aoMudar={aoMudar}
        aoAbrir={nada}
        aoCriarSubpagina={semSubpagina}
        aoRemoverSubpagina={nada}
        aoReordenarSubpaginas={nada}
        compacto
        semPaginas
        comAnotacao={comAnotacao}
        aoFerramentas={soTexto ? nada : undefined}
        lugar={lugar}
        aoControle={aoControle}
      />
    </EnderecoDasImagens.Provider>
  );
}
