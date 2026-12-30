"use client";

import { useRef, useState } from "react";

import { useFazerLicao, useLicoes } from "@/hooks/vendas/useTreinoDeVendas";
import { CaretLeft, CaretRight, CheckCircle, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { opcoesDaLicao } from "@/lib/vendas/metodos";
import {
  MOMENTOS,
  buscarTecnicas,
  tecnicasEmVigor,
  textoDaTecnica,
  type Momento,
  type Tecnica,
} from "@/lib/vendas/tecnicas";

import { JanelaDaLicao, NoRoteiro } from "./licao";
import { NovaTecnica } from "./NovaTecnica";
import { MultiplaEscolha } from "./MultiplaEscolha";
import { CAMPO, Cartao, Escolha, SECUNDARIO } from "./pecas";

/** TÉCNICAS (Vendas › Técnicas): jogadas para cada momento da conversa. Fica feita ao acertar o exercício. */
export function Tecnicas({ inicial }: { inicial?: string }) {
  const licoes = useLicoes();
  const [aberta, setAberta] = useState<string | null>(inicial ?? null);
  const [busca, setBusca] = useState("");
  const [momento, setMomento] = useState<Momento | null>(null);
  const topo = useRef<HTMLDivElement>(null);

  if (licoes.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!licoes.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir as técnicas.</p>
        <button type="button" className={SECUNDARIO} onClick={() => void licoes.refetch()}>
          Tentar de novo
        </button>
      </Cartao>
    );

  const { tecnicasEditadas, tecnicasNovas, podeEditar } = licoes.data;
  const todas = tecnicasEmVigor(tecnicasEditadas, tecnicasNovas);
  const feitas = new Set(licoes.data.feitas);
  const ir = (id: string | null) => {
    setAberta(id);
    // A técnica é longa: a próxima começa do começo.
    if ((topo.current?.getBoundingClientRect().top ?? 0) < 0)
      topo.current?.scrollIntoView({ block: "start" });
  };
  const tecnica = todas.find((t) => t.id === aberta);
  const achadas = buscarTecnicas(todas, busca).filter((t) => !momento || t.momento === momento);
  const grupos = MOMENTOS.map((m) => ({
    ...m,
    tecnicas: achadas.filter((t) => t.momento === m.id),
  })).filter((g) => g.tecnicas.length > 0);

  return (
    <div ref={topo} className="grid min-w-0 scroll-mt-20 gap-5">
      {tecnica ? (
        <TecnicaAberta
          key={aberta}
          tecnica={tecnica}
          proxima={todas[todas.indexOf(tecnica) + 1]}
          editada={tecnica.id in tecnicasEditadas}
          nova={!!tecnicasNovas?.some((t) => t.id === tecnica.id)}
          podeEditar={podeEditar}
          aoIr={ir}
        />
      ) : (
        <>
          <Cartao>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold">Qual é o momento?</h2>
              <span className="shrink-0 text-sm font-medium tabular-nums">
                {todas.filter((t) => feitas.has(t.id)).length} de {todas.length} feitas
              </span>
            </div>
            <input
              type="search"
              value={busca}
              aria-label="Buscar técnica"
              placeholder="Buscar: nota, silêncio, sócio…"
              onChange={(e) => setBusca(e.target.value)}
              className={cn(CAMPO, "h-12")}
            />
            <Escolha
              rotulo="Momento da conversa"
              rotuloEscondido
              opcoes={MOMENTOS}
              valor={momento}
              limpa
              aoEscolher={setMomento}
            />
            {podeEditar ? <NovaTecnica momento={momento} /> : null}
          </Cartao>
          {grupos.length > 0 ? (
            <div className="grid items-start gap-5 xl:grid-cols-2">
              {grupos.map((g) => (
                <Cartao key={g.id}>
                  <h2 className="text-xl font-bold">{g.rotulo}</h2>
                  <ul className="divide-y overflow-hidden rounded-xl border">
                    {g.tecnicas.map((t) => (
                      <li key={t.id}>
                        <button
                          type="button"
                          onClick={() => ir(t.id)}
                          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
                        >
                          <span className="grid min-w-0 flex-1 gap-0.5">
                            <span className="text-base font-semibold break-words">{t.nome}</span>
                            <span className="text-sm text-muted-foreground">{t.ideia}</span>
                          </span>
                          {feitas.has(t.id) ? (
                            <CheckCircle
                              size={24}
                              weight="fill"
                              aria-label="Feita"
                              className="shrink-0 text-success-fg"
                            />
                          ) : (
                            <CaretRight
                              size={18}
                              aria-hidden
                              className="shrink-0 text-muted-foreground"
                            />
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                </Cartao>
              ))}
            </div>
          ) : (
            <Cartao>
              <p className="text-base">Nenhuma técnica com essas palavras.</p>
              <button
                type="button"
                className={cn(SECUNDARIO, "w-fit")}
                onClick={() => {
                  setBusca("");
                  setMomento(null);
                }}
              >
                Ver todas
              </button>
            </Cartao>
          )}
        </>
      )}
    </div>
  );
}

function TecnicaAberta({
  tecnica: t,
  proxima,
  editada,
  nova,
  podeEditar,
  aoIr,
}: {
  tecnica: Tecnica;
  proxima: Tecnica | undefined;
  editada: boolean;
  /** A agência criou no aplicativo: não há original para voltar, e dá para apagar. */
  nova: boolean;
  podeEditar: boolean;
  aoIr: (id: string | null) => void;
}) {
  const fazer = useFazerLicao();
  const [editando, setEditando] = useState(false);
  const momento = MOMENTOS.find((m) => m.id === t.momento)!;
  return (
    <Cartao className="mx-auto w-full max-w-3xl gap-5">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => aoIr(null)}
          className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-base font-semibold text-muted-foreground"
        >
          <CaretLeft size={18} aria-hidden />
          Técnicas
        </button>
        <span className="text-sm font-medium">Momento: {momento.rotulo.toLowerCase()}</span>
      </div>
      <div className="grid min-w-0 gap-1">
        <h2 className="text-2xl leading-tight font-bold break-words">{t.nome}</h2>
        <p className="text-base text-muted-foreground">{t.ideia}</p>
      </div>
      {/* A fala vem primeiro: quem abre no meio da conversa precisa dela já. */}
      <div className="grid gap-1 rounded-xl bg-accent-soft px-4 py-4">
        <h3 className="text-sm font-medium text-muted-foreground">Como falar</h3>
        <p className="text-lg leading-relaxed font-semibold break-words">“{t.fale}”</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid content-start gap-1 rounded-xl border px-4 py-3">
          <h3 className="text-sm font-medium text-muted-foreground">Quando usar</h3>
          <p className="text-base leading-relaxed break-words">{t.quando}</p>
        </div>
        <div className="grid content-start gap-1 rounded-xl border px-4 py-3">
          <h3 className="text-sm font-medium text-muted-foreground">Quando não usar</h3>
          <p className="text-base leading-relaxed break-words">{t.naoUse}</p>
        </div>
      </div>
      <p className="text-base leading-relaxed break-words whitespace-pre-line sm:text-lg sm:leading-relaxed">
        {t.explicacao}
      </p>
      <div className="grid gap-1 rounded-xl border px-4 py-3">
        <h3 className="text-sm font-medium text-muted-foreground">O erro mais comum</h3>
        <p className="text-base leading-relaxed break-words text-error-fg">{t.evite}</p>
      </div>
      {t.momento === "retomar" ? null : <NoRoteiro etapa={momento.etapa} />}

      <section className="grid gap-3 border-t pt-5" aria-label="Exercício">
        <h3 className="text-lg font-semibold">Agora é a sua vez</h3>
        <p className="text-base leading-relaxed break-words">{t.cena}</p>
        <MultiplaEscolha
          // Editou a técnica: o exercício recomeça com o texto novo.
          key={JSON.stringify([t.certa, t.erradas])}
          opcoes={opcoesDaLicao(t)}
          aoResponder={(resultado) => fazer(t.id, resultado)}
          aoSeguir={() => aoIr(proxima?.id ?? null)}
          seguir={proxima ? `Próxima: ${proxima.nome}` : "Concluir"}
        />
      </section>

      {podeEditar ? (
        <button type="button" className={cn(SECUNDARIO, "w-fit")} onClick={() => setEditando(true)}>
          <PencilSimple size={18} aria-hidden />
          Editar técnica
        </button>
      ) : null}
      {editando ? (
        <JanelaDaLicao
          id={t.id}
          texto={nova ? { ...textoDaTecnica(t), momento: t.momento } : textoDaTecnica(t)}
          editada={editada}
          aoApagar={() => aoIr(null)}
          aoFechar={() => setEditando(false)}
        />
      ) : null}
    </Cartao>
  );
}
