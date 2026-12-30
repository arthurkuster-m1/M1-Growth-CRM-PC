"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useGuardarResposta } from "@/hooks/vendas/useTreinoDeVendas";
import { CheckCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  marcaDoTexto,
  ordemDeApagar,
  pedacosDasEtapas,
  type EtapaDoRoteiro,
} from "@/lib/vendas/roteiro";

import { Cartao, Escolha, PRIMARIO, SECUNDARIO } from "./pecas";

interface Guardado {
  marca: string;
  semente: number;
  apagadas: number;
}
const PASSOS = [
  { id: "1", rotulo: "Uma palavra por vez" },
  { id: "3", rotulo: "Três palavras por vez" },
  { id: "5", rotulo: "Cinco palavras por vez" },
] as const;

/** O ponto em que a pessoa parou fica no aparelho dela: um roteiro inteiro leva mais de um dia. */
const lugar = (id: string, parte: string) => `m1:treino-do-roteiro:${id}:${parte}`;
function ler(chave: string, marca: string, total: number): Guardado | null {
  try {
    const g = JSON.parse(localStorage.getItem(chave) ?? "null") as Guardado | null;
    return g && g.marca === marca && g.apagadas > 0 && g.apagadas < total ? g : null;
  } catch {
    return null;
  }
}
function escrever(chave: string, g: Guardado | null) {
  try {
    if (g) localStorage.setItem(chave, JSON.stringify(g));
    else localStorage.removeItem(chave);
  } catch {
    // Navegador sem armazenamento: o treino funciona, só não continua de onde parou.
  }
}

/** TREINAR ROTEIRO: ler em voz alta, apagar uma palavra, ler de novo completando, até sumir tudo. */
export function TreinarRoteiro({
  id,
  etapas,
  aoSair,
}: {
  id: string;
  etapas: readonly EtapaDoRoteiro[];
  aoSair: () => void;
}) {
  const [parte, setParte] = useState("tudo");
  const partes = [
    { id: "tudo", rotulo: "Roteiro inteiro" },
    ...etapas.map((e, i) => ({ id: String(i), rotulo: e.titulo || `Parte ${i + 1}` })),
  ];
  return (
    <Cartao className="mx-auto w-full max-w-3xl gap-5">
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h2 className="text-xl font-bold">Treinar roteiro</h2>
          <p className="text-base text-muted-foreground">
            Leia tudo em voz alta e apague uma palavra. Leia de novo, completando o espaço, até não
            sobrar nenhuma.
          </p>
        </div>
        <button
          type="button"
          onClick={aoSair}
          className="min-h-11 shrink-0 px-2 text-base font-semibold text-muted-foreground"
        >
          Sair
        </button>
      </div>
      {etapas.length > 1 ? (
        <Escolha
          rotulo="Qual parte?"
          opcoes={partes}
          valor={parte}
          aoEscolher={(p) => p && setParte(p)}
        />
      ) : null}
      <Ensaio
        key={parte}
        chave={lugar(id, parte)}
        item={`roteiro:${id}:${parte}`}
        etapas={parte === "tudo" ? etapas : [etapas[Number(parte)]!]}
        aoSair={aoSair}
      />
    </Cartao>
  );
}

function Ensaio({
  chave,
  item,
  etapas,
  aoSair,
}: {
  chave: string;
  item: string;
  etapas: readonly EtapaDoRoteiro[];
  aoSair: () => void;
}) {
  const guardar = useGuardarResposta();
  const texto = useMemo(() => pedacosDasEtapas(etapas), [etapas]);
  const marca = useMemo(() => marcaDoTexto(etapas), [etapas]);
  const { total } = texto;
  // Só monta depois de um toque na tela: aqui sempre há navegador.
  const [{ semente, apagadas }, setPonto] = useState(
    () => ler(chave, marca, total) ?? { semente: Date.now(), apagadas: 0 },
  );
  const [passo, setPasso] = useState<(typeof PASSOS)[number]["id"]>("1");
  const [espiando, setEspiando] = useState<number | null>(null);
  const ordem = useMemo(() => ordemDeApagar(total, semente), [total, semente]);
  const sumiram = useMemo(() => new Set(ordem.slice(0, apagadas)), [ordem, apagadas]);
  const inicio = useRef<HTMLDivElement>(null);
  const acabou = total > 0 && apagadas >= total;

  useEffect(() => {
    if (espiando === null) return;
    const volta = setTimeout(() => setEspiando(null), 1500);
    return () => clearTimeout(volta);
  }, [espiando]);

  const ir = (n: number, nova = semente) => {
    const novas = Math.max(0, Math.min(total, n));
    setEspiando(null);
    setPonto({ semente: nova, apagadas: novas });
    escrever(chave, novas > 0 && novas < total ? { marca, semente: nova, apagadas: novas } : null);
    // Vai ler tudo de novo: se o começo saiu da tela, ela volta para lá.
    // Rola só o conteúdo (`main`): `scrollIntoView` arrastaria a casca do app junto.
    const texto = inicio.current;
    const rolagem = texto?.closest("main");
    if (novas > apagadas && texto && rolagem) {
      const falta = texto.getBoundingClientRect().top - rolagem.getBoundingClientRect().top;
      if (falta < 0) rolagem.scrollTo({ top: rolagem.scrollTop + falta - 12 });
    }
    if (novas === total && apagadas < total)
      guardar({ jogo: "roteiro", item, tipo: null, resultado: 2 });
  };

  return (
    <>
      <div ref={inicio} className="grid gap-5 rounded-xl border p-4 sm:p-6">
        {texto.etapas.map((e, i) => (
          <div key={i} className="grid gap-2">
            {e.titulo ? (
              <h3 className="text-sm font-semibold text-muted-foreground">{e.titulo}</h3>
            ) : null}
            {e.falas.map((fala, j) => (
              <p key={j} className="text-lg leading-loose break-words sm:text-xl sm:leading-loose">
                {fala.map((p, k) =>
                  p.palavra === null || !sumiram.has(p.palavra) ? (
                    <span key={k}>{p.texto}</span>
                  ) : (
                    <button
                      key={k}
                      type="button"
                      aria-label="Palavra apagada: espiar"
                      onClick={() => setEspiando(p.palavra)}
                      className={cn(
                        "inline border-b-2 select-none",
                        espiando === p.palavra ? "text-primary" : "text-transparent",
                        // A que acabou de sumir fica marcada, para o olho achar.
                        ordem.indexOf(p.palavra) >= apagadas - Number(passo)
                          ? "border-primary bg-accent-soft"
                          : "border-foreground/50",
                      )}
                    >
                      {p.texto}
                    </button>
                  ),
                )}
              </p>
            ))}
          </div>
        ))}
      </div>

      <div className="sticky bottom-[var(--rodape-ocupado,0px)] -mx-4 -mb-4 grid gap-3 rounded-b-2xl border-t bg-card p-4 sm:-mx-6 sm:-mb-6 sm:px-6">
        <div className="flex items-center gap-3">
          <div aria-hidden className="h-2 min-w-0 flex-1 rounded-full bg-secondary">
            <div
              className="h-2 rounded-full bg-primary transition-[width]"
              style={{ width: `${total ? (apagadas / total) * 100 : 0}%` }}
            />
          </div>
          <span role="status" className="shrink-0 text-sm font-medium tabular-nums">
            {apagadas} de {total} palavras
          </span>
        </div>
        {acabou ? (
          <>
            <p className="flex items-start gap-2 text-base font-medium text-success-fg">
              <CheckCircle size={22} weight="fill" aria-hidden className="mt-px shrink-0" />
              Não sobrou nenhuma. Fale tudo mais uma vez: se saiu, você decorou.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={SECUNDARIO} onClick={() => ir(0, Date.now())}>
                Recomeçar
              </button>
              <button type="button" className={PRIMARIO} onClick={aoSair}>
                Terminar
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              className={PRIMARIO}
              disabled={total === 0}
              onClick={() => ir(apagadas + Number(passo))}
            >
              {passo === "1" ? "Li tudo, apagar uma palavra" : `Li tudo, apagar ${passo} palavras`}
            </button>
            <div className="flex items-center gap-1 sm:gap-2">
              <div role="group" aria-label="Palavras por vez" className="flex flex-1 gap-1">
                {PASSOS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={passo === p.id}
                    aria-label={p.rotulo}
                    title={p.rotulo}
                    onClick={() => setPasso(p.id)}
                    className={cn(
                      "size-11 rounded-full border text-base font-medium",
                      passo === p.id
                        ? "border-primary bg-accent-soft text-primary"
                        : "bg-card hover:bg-secondary",
                    )}
                  >
                    {p.id}
                  </button>
                ))}
              </div>
              {apagadas > 0 ? (
                <>
                  <button
                    type="button"
                    className="min-h-11 px-1.5 text-base font-semibold sm:px-2"
                    onClick={() => ir(apagadas - Number(passo))}
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    className="min-h-11 px-1.5 text-base font-semibold sm:px-2"
                    onClick={() => ir(0, Date.now())}
                  >
                    Recomeçar
                  </button>
                </>
              ) : null}
            </div>
          </>
        )}
      </div>
    </>
  );
}
