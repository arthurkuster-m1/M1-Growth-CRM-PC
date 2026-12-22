"use client";

import { X } from "@/lib/ui/icons";
import { PALETA, hexDaCor } from "@/lib/anotacoes/blocosVisuais";

/** Uma fileira de cores: "sem cor" (o padrão do bloco), as da paleta e uma cor livre (o seletor do navegador). */
export function Amostras({ valor, aoEscolher, rotulo }: { valor: string | undefined; aoEscolher: (v: string | undefined) => void; rotulo: string }) {
  const atual = hexDaCor(valor);
  return (
    <div className="an-cor-amostras" role="radiogroup" aria-label={rotulo}>
      <button type="button" role="radio" aria-checked={!valor} className={`an-cor-amostra is-padrao${!valor ? " is-atual" : ""}`} title="Padrão" aria-label="Padrão" onClick={() => aoEscolher(undefined)}><X size={10} weight="bold" aria-hidden /></button>
      {PALETA.map((c) => <button key={c.id} type="button" role="radio" aria-checked={valor === c.id} className={`an-cor-amostra${valor === c.id ? " is-atual" : ""}`} style={{ background: c.hex }} title={c.nome} aria-label={c.nome} onClick={() => aoEscolher(c.id)} />)}
      <label className={`an-cor-amostra is-livre${valor && /^#/.test(valor) ? " is-atual" : ""}`} title="Outra cor" style={valor && /^#/.test(valor) ? { background: valor } : undefined}>
        <input type="color" value={atual ?? "#3b6fd4"} aria-label="Outra cor" onChange={(e) => aoEscolher(e.target.value)} />
      </label>
    </div>
  );
}
