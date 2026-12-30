"use client";

import type { ReactNode } from "react";

import { usePainelDaEquipe } from "@/hooks/vendas/useTreinoDeVendas";
import { TrendDown, TrendUp } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { DIAS_DO_PAINEL, type PessoaNoPainel } from "@/lib/vendas/equipe";
import { rotuloDaObjecao } from "@/lib/vendas/objecoes";

import { AVISO_SEM_BANCO, Aviso, Cartao, SECUNDARIO } from "./pecas";

/** Sem treinar há tantos dias, o painel chama a atenção. */
const PARADO = 7;

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function ultimoTreino(parado: number | null): string {
  if (parado === null) return `Sem treino há mais de ${DIAS_DO_PAINEL * 2} dias`;
  if (parado === 0) return "Treinou hoje";
  if (parado === 1) return "Treinou ontem";
  return `Último treino há ${parado} dias`;
}

/** EQUIPE (Vendas › Equipe, só gerente): quem treinou, o acerto, a evolução e onde a equipe erra. */
export function Equipe() {
  const painel = usePainelDaEquipe();
  if (painel.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!painel.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir o painel.</p>
        <button type="button" className={SECUNDARIO} onClick={() => void painel.refetch()}>
          Tentar de novo
        </button>
      </Cartao>
    );
  const p = painel.data;
  if (p.pessoas.length === 0)
    return (
      <>
        {p.semBanco ? <Aviso>{AVISO_SEM_BANCO}</Aviso> : null}
        <Cartao>
          <h2 className="text-lg font-semibold">Ainda não há vendedores</h2>
          <p className="text-base">
            Convide os vendedores em Configurações › Equipe. Quem treinar aparece aqui.
          </p>
        </Cartao>
      </>
    );
  const pior = p.porTipo.find((t) => t.acerto < 80);
  return (
    <>
      {p.semBanco ? <Aviso>{AVISO_SEM_BANCO}</Aviso> : null}
      <Cartao>
        <dl className="grid divide-y rounded-xl border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Numero rotulo="Treinaram nos últimos 7 dias">
            {p.naSemana} de {p.pessoas.length}
          </Numero>
          <Numero rotulo={`Acerto da equipe em ${DIAS_DO_PAINEL} dias`}>
            {p.acerto === null ? "–" : `${p.acerto}%`}
          </Numero>
          <Numero rotulo="Onde a equipe mais erra">
            {pior ? rotuloDaObjecao(pior.tipo) : "–"}
          </Numero>
        </dl>
      </Cartao>

      <Cartao>
        <div className="grid gap-1">
          <h2 className="text-lg font-semibold">Pessoas</h2>
          <p className="text-sm text-muted-foreground">
            Dias com treino e acerto dos últimos {DIAS_DO_PAINEL} dias. Nos cartões, quem diz se
            sabia é a própria pessoa.
          </p>
        </div>
        <ul className="divide-y overflow-hidden rounded-xl border">
          {p.pessoas.map((x) => (
            <Pessoa key={x.id} pessoa={x} totalDeLicoes={p.totalDeLicoes} />
          ))}
        </ul>
      </Cartao>

      {p.porTipo.length > 0 ? (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Cartao>
            <h2 className="text-lg font-semibold">Acerto por tipo de objeção</h2>
            <ul className="grid gap-4">
              {p.porTipo.map((t) => (
                <li key={t.tipo} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-base font-medium">{rotuloDaObjecao(t.tipo)}</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      <strong className="text-base font-semibold text-foreground">
                        {t.acerto}%
                      </strong>{" "}
                      de {plural(t.respostas, "resposta", "respostas")}
                    </span>
                  </div>
                  <div aria-hidden className="h-2 rounded-full bg-secondary">
                    <div
                      className="h-2 rounded-full bg-primary"
                      style={{ width: `${t.acerto}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </Cartao>
          <Cartao>
            <h2 className="text-lg font-semibold">As que mais derrubam a equipe</h2>
            {p.maisErradas.length > 0 ? (
              <ol className="divide-y overflow-hidden rounded-xl border">
                {p.maisErradas.map((o) => (
                  <li
                    key={o.objecao}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-base"
                  >
                    <span className="min-w-0 font-medium break-words">“{o.objecao}”</span>
                    <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                      {plural(o.erros, "erro", "erros")} em {o.respostas}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-base">Nenhuma objeção errada duas vezes ou mais.</p>
            )}
            {p.maisErradas.length > 0 ? (
              <p className="text-base">
                Boas para abrir a próxima reunião: cada pessoa responde uma em voz alta.
              </p>
            ) : null}
          </Cartao>
        </div>
      ) : null}
    </>
  );
}

function Numero({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 sm:grid sm:content-start sm:justify-stretch sm:gap-0.5">
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="shrink-0 text-right text-xl font-bold tabular-nums sm:text-left">
        {children}
      </dd>
    </div>
  );
}

function Pessoa({ pessoa: x, totalDeLicoes }: { pessoa: PessoaNoPainel; totalDeLicoes: number }) {
  const parado = x.parado === null || x.parado >= PARADO;
  return (
    <li className="grid gap-3 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center">
      <div className="grid min-w-0 gap-1">
        <h3 className="text-base font-semibold break-words">{x.nome}</h3>
        <span
          className={cn(
            "w-fit text-sm",
            parado
              ? "rounded-full bg-warning-bg px-2.5 py-0.5 font-medium text-warning-fg"
              : "text-muted-foreground",
          )}
        >
          {ultimoTreino(x.parado)}
          {x.respostas > 0 ? ` · ${plural(x.respostas, "resposta", "respostas")}` : null}
        </span>
        {x.fraco ? (
          <p className="text-sm">
            Precisa treinar: <strong>{rotuloDaObjecao(x.fraco).toLowerCase()}</strong>
          </p>
        ) : null}
      </div>
      <dl className="grid grid-cols-3 gap-3">
        <Medida rotulo="Dias" valor={String(x.dias)}>
          de {DIAS_DO_PAINEL}
        </Medida>
        <Medida rotulo="Acerto" valor={x.acerto === null ? "–" : `${x.acerto}%`}>
          <Evolucao pontos={x.evolucao} />
        </Medida>
        <Medida rotulo="Lições" valor={String(x.licoes)}>
          de {totalDeLicoes}
        </Medida>
      </dl>
    </li>
  );
}

function Medida({
  rotulo,
  valor,
  children,
}: {
  rotulo: string;
  valor: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 content-start gap-0.5">
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="grid gap-0.5">
        <span className="text-xl font-bold tabular-nums">{valor}</span>
        <span className="text-sm text-muted-foreground tabular-nums">{children}</span>
      </dd>
    </div>
  );
}

/** Contra os 30 dias de antes. Pouca mudança (até 4 pontos) é "igual": não vale alarme. */
function Evolucao({ pontos }: { pontos: number | null }) {
  if (pontos === null) return null;
  if (Math.abs(pontos) < 5) return <>igual a antes</>;
  const subiu = pontos > 0;
  const Icone = subiu ? TrendUp : TrendDown;
  return (
    <span className="inline-flex items-center gap-1">
      <Icone
        size={16}
        weight="bold"
        aria-hidden
        className={cn("shrink-0", subiu ? "text-success-fg" : "text-error-fg")}
      />
      {subiu ? "subiu" : "caiu"} {Math.abs(pontos)}
    </span>
  );
}
