"use client";

import { useMemo } from "react";

import { BOTAO, diaCurto } from "@/components/conteudo/Pecas";
import { usePlanejamento } from "@/hooks/conteudo/usePlanejamento";
import { opcaoDe, OPCOES_DE_FORMATO, type PecaResumida } from "@/lib/conteudo/pecas";
import {
  agruparPorDia,
  diaDoPlano,
  DIAS_DO_PLANO,
  diasQuePedem,
} from "@/lib/conteudo/planejamento";

/** Na página da peça: os próximos dias do planejamento que ainda esperam uma peça deste formato. */
export function DiasQuePedem({
  peca,
  pecas,
  aoEscolher,
}: {
  peca: PecaResumida;
  pecas: readonly PecaResumida[];
  aoEscolher: (dia: string) => void;
}) {
  const { dados } = usePlanejamento(true);
  const porDia = useMemo(() => agruparPorDia(pecas), [pecas]);
  if (!dados || peca.status === "ideia") return null;
  const dias = diasQuePedem(dados.planos, porDia, peca.formato, dados.hoje);
  if (dias.length === 0) return null;
  const formato = opcaoDe(OPCOES_DE_FORMATO, peca.formato)?.rotulo.toLowerCase() ?? "uma peça";
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">
        O planejamento ainda pede {formato} nestes dias:
      </p>
      <div className="flex flex-wrap gap-2">
        {dias.map((d) => (
          <button key={d} type="button" onClick={() => aoEscolher(d)} className={BOTAO}>
            {DIAS_DO_PLANO[diaDoPlano(d)]}, {diaCurto(d)}
          </button>
        ))}
      </div>
    </div>
  );
}
