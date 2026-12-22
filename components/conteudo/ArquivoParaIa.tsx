"use client";

import Link from "next/link";

import { baixarArquivos } from "@/components/conteudo/baixar";
import { BOTAO, BOTAO_PRINCIPAL, CAMPO, CARTAO, copiarTexto } from "@/components/conteudo/Pecas";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { useConfigDoConteudo } from "@/hooks/conteudo/usePecas";
import { usePlaybook } from "@/hooks/conteudo/usePlaybook";
import { arquivoDaPeca, PRODUCAO, type ContextoDaPeca } from "@/lib/conteudo/arquivo-para-ia";
import { PRODUCOES, type Peca, type ProducaoDaPeca } from "@/lib/conteudo/pecas";
import { Copy, DownloadSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** O que o arquivo leva além da peça: o gancho, a linha editorial e o recado fixo da marca. */
export function useContextoDasPecas(ligado = true) {
  const { dados } = usePlaybook();
  const { config } = useConfigDoConteudo(ligado);
  return (peca: Peca, ganchoId: string | null): ContextoDaPeca => ({
    gancho: dados?.ganchos.find((g) => g.id === ganchoId)?.texto,
    atributoDaLinha: dados?.linhas.find((l) => l.nome === peca.linha_editorial)?.atributo,
    instrucoesPadrao: config?.instrucoes_padrao,
  });
}

/** O ARQUIVO PARA A IA: como a peça vai ser feita, o recado dela e o `.md` pronto para baixar. */
export function ArquivoParaIa({
  peca,
  ganchoId,
  aoMudarProducao,
  aoMudarInstrucoes,
}: {
  /** A peça como está na tela, com o que ainda não terminou de salvar. */
  peca: Peca;
  ganchoId: string | null;
  aoMudarProducao: (producao: ProducaoDaPeca | null) => void;
  aoMudarInstrucoes: (instrucoes: string) => void;
}) {
  const contexto = useContextoDasPecas()(peca, ganchoId);
  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div>
        <h2 className="text-base font-semibold">Arquivo para a IA</h2>
        <p className="text-sm text-muted-foreground">
          Baixe e envie para a IA, sozinho ou junto com o vídeo gravado. Vão o roteiro, as
          anotações, a legenda e as instruções, cada um no seu lugar.
        </p>
      </div>
      <label className="grid gap-1.5 text-sm font-medium">
        Como vai ser feita
        <SelectDoApp
          value={peca.producao ?? ""}
          onChange={(e) => aoMudarProducao(PRODUCOES.find((p) => p === e.target.value) ?? null)}
          className="min-h-11 w-full"
        >
          <option value="">Não definido</option>
          {PRODUCOES.map((p) => (
            <option key={p} value={p}>
              {PRODUCAO[p].rotulo}
            </option>
          ))}
        </SelectDoApp>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Instruções para a IA nesta peça
        <textarea
          value={peca.instrucoes ?? ""}
          rows={4}
          maxLength={20_000}
          placeholder="Ex.: ritmo rápido, legendas grandes, trilha leve, 30 segundos, vertical."
          onChange={(e) => aoMudarInstrucoes(e.target.value)}
          className={cn(CAMPO, "py-2.5 leading-relaxed font-normal")}
        />
      </label>
      <p className="text-sm text-muted-foreground">
        O cliente não vê as instruções nem as anotações. O que vale para todas as peças fica nas{" "}
        <Link href="/app/conteudo/configuracoes" className="font-medium text-primary underline">
          Configurações
        </Link>
        .
      </p>
      <div className="grid grid-cols-1 gap-2 sm:flex">
        <button
          type="button"
          onClick={() => void baixarArquivos([{ peca, contexto }])}
          className={BOTAO_PRINCIPAL}
        >
          <DownloadSimple size={18} aria-hidden />
          Baixar arquivo
        </button>
        <button
          type="button"
          onClick={() =>
            void copiarTexto(arquivoDaPeca(peca, contexto), "Copiado. É só colar na IA.")
          }
          className={BOTAO}
        >
          <Copy size={18} aria-hidden />
          Copiar o texto
        </button>
      </div>
    </section>
  );
}
