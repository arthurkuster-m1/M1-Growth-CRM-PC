"use client";

import { formatDistanceToNowStrict } from "date-fns";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { BOTAO_DA_LINHA, LinhaDeAlerta } from "@/components/alertas/LinhaDeAlerta";
import { Button } from "@/components/ui/button";
import { useLocaleDeData } from "@/hooks/i18n/useLocaleDeData";
import { useAlertasOcultos } from "@/hooks/useAlertasOcultos";
import {
  agruparAlertas,
  temAlertaGrave,
  type Alerta,
  type BotaoDoAlerta,
  type GrupoDeAlertas,
} from "@/lib/alertas/alertas";
import { ArrowCounterClockwise, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Os alertas já agrupados, separados entre os que aparecem e os que a pessoa ocultou.
 * `mostrarOcultos` traz todos (o histórico de resolvidos, onde ocultar não faz sentido).
 */
export function useListaDeAlertas(alertas: readonly Alerta[], mostrarOcultos = false) {
  const { ocultos, ocultar, restaurar } = useAlertasOcultos();
  const escondido = (a: Alerta) => !mostrarOcultos && ocultos.has(a.chave);
  const escondidos = alertas.filter(escondido);
  return {
    visiveis: agruparAlertas(alertas.filter((a) => !escondido(a))),
    escondidos: agruparAlertas(escondidos),
    /** Quantos avisos (não itens) estão ocultos: o que sai do número do sino. */
    totalEscondidos: escondidos.length,
    ocultar,
    restaurar,
  };
}

/** O número ao lado do título: vermelho quando há algo grave. */
export function ContagemDeAlertas({ grupos }: { grupos: readonly GrupoDeAlertas[] }) {
  if (grupos.length === 0) return null;
  return (
    <span
      data-testid="contagem-de-alertas"
      className={cn(
        "grid h-6 min-w-6 place-items-center rounded-full px-2 text-xs font-bold text-white",
        temAlertaGrave(grupos) ? "bg-error" : "bg-warning",
      )}
    >
      {grupos.length}
    </span>
  );
}

/**
 * A lista de alertas do app inteiro (Início, sino, Central, painel da agência, Finanças).
 * Quem chama entrega os grupos de `useListaDeAlertas` e, se quiser, os botões de cada alerta.
 */
export function ListaDeAlertas({
  lista,
  maximo,
  acoes,
  acaoDoGrupo,
  aoAbrir,
  vazio,
  testid,
}: {
  lista: ReturnType<typeof useListaDeAlertas>;
  /** Mostra só os primeiros; quem chama oferece o caminho para o resto. */
  maximo?: number;
  /** Botões extras dentro de cada alerta aberto (marcar como resolvido). */
  acoes?: (alerta: Alerta) => ReactNode;
  /** Troca o X de ocultar por outra ação da linha (no sino, marcar como lida). */
  acaoDoGrupo?: (grupo: GrupoDeAlertas) => ReactNode;
  aoAbrir?: (grupo: GrupoDeAlertas) => void;
  /** O que mostrar quando não sobra nenhum alerta visível. */
  vazio?: ReactNode;
  testid?: string;
}) {
  const [vendoOcultos, setVendoOcultos] = useState(false);
  const { visiveis, escondidos, ocultar, restaurar } = lista;

  const linha = (g: GrupoDeAlertas, oculto: boolean) => {
    const chaves = g.itens.map((a) => a.chave);
    return (
      <LinhaDeAlerta
        key={g.id}
        testid={testid}
        tom={g.tom}
        titulo={g.titulo}
        rotulo={g.rotulo}
        contagem={g.itens.length}
        href={g.href}
        aoAbrir={() => aoAbrir?.(g)}
        apagada={oculto}
        depois={
          acaoDoGrupo ? (
            acaoDoGrupo(g)
          ) : (
            <button
              type="button"
              onClick={() => (oculto ? restaurar(chaves) : ocultar(chaves))}
              aria-label={`${oculto ? "Mostrar de novo" : "Ocultar"} o alerta: ${g.titulo}`}
              title={oculto ? "Mostrar de novo" : "Ocultar só para mim (ok, já vi)"}
              className={BOTAO_DA_LINHA}
            >
              {oculto ? (
                <ArrowCounterClockwise size={16} aria-hidden />
              ) : (
                <X size={16} weight="bold" aria-hidden />
              )}
            </button>
          )
        }
      >
        <DetalhesDoGrupo grupo={g} acoes={acoes} aoAbrir={() => aoAbrir?.(g)} />
      </LinhaDeAlerta>
    );
  };

  return (
    <div className="@container flex min-w-0 flex-col gap-2">
      {visiveis.length === 0 ? (
        vazio
      ) : (
        <ul className="flex flex-col gap-1.5">
          {visiveis.slice(0, maximo).map((g) => linha(g, false))}
        </ul>
      )}
      {!acaoDoGrupo && escondidos.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => setVendoOcultos((v) => !v)}
            aria-expanded={vendoOcultos}
            className="min-h-11 self-start text-sm text-muted-foreground underline hover:text-foreground sm:min-h-8"
          >
            {vendoOcultos
              ? "Esconder os ocultos"
              : `${escondidos.length} ${escondidos.length === 1 ? "oculto" : "ocultos"} · ver`}
          </button>
          {vendoOcultos ? (
            <ul className="flex flex-col gap-1.5">{escondidos.map((g) => linha(g, true))}</ul>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function DetalhesDoGrupo({
  grupo,
  acoes,
  aoAbrir,
}: {
  grupo: GrupoDeAlertas;
  acoes?: (alerta: Alerta) => ReactNode;
  aoAbrir: () => void;
}) {
  const varios = grupo.itens.length > 1;
  const { ficha } = grupo;
  return (
    <div className="flex flex-col gap-3">
      {grupo.dados.length > 0 ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
          {grupo.dados.map((d) => (
            <div key={d.rotulo} className="contents">
              <dt className="text-muted-foreground">{d.rotulo}</dt>
              <dd className="font-medium break-words">{d.valor}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {varios && ficha ? (
        <div>
          <Destino botao={ficha} aoAbrir={aoAbrir} principal />
        </div>
      ) : null}
      <ul
        className={cn(
          "flex flex-col",
          varios && "divide-y divide-dashed",
          varios && (grupo.dados.length > 0 || ficha) ? "border-t border-dashed" : "-mt-1",
        )}
      >
        {grupo.itens.map((a) => {
          const botoes = varios || !ficha ? a.botoes : [...a.botoes, ficha];
          // Dois botões para o mesmo lugar seriam um só.
          const semRepetir = botoes.filter(
            (b, i) => botoes.findIndex((o) => o.href === b.href) === i,
          );
          return (
            <li key={a.id} className={cn("flex flex-col gap-2", varios && "py-3 last:pb-0")}>
              {a.frase || varios ? (
                <p className="font-semibold break-words">{a.frase ?? a.rotulo}</p>
              ) : null}
              {a.textos.map((texto) => (
                <p key={texto} className="break-words whitespace-pre-wrap text-muted-foreground">
                  {texto}
                </p>
              ))}
              {a.uso !== undefined ? <BarraDeUso uso={a.uso} tom={a.tom} /> : null}
              {a.quando ? <Quando iso={a.quando} /> : null}
              <div className="flex flex-wrap gap-2 empty:hidden">
                {semRepetir.map((b, i) => (
                  <Destino
                    key={b.href}
                    botao={b}
                    aoAbrir={aoAbrir}
                    principal={!varios && i === 0}
                  />
                ))}
                {acoes?.(a)}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Destino({
  botao,
  aoAbrir,
  principal,
}: {
  botao: BotaoDoAlerta;
  aoAbrir: () => void;
  principal: boolean;
}) {
  return (
    <Button
      asChild
      size="sm"
      variant={principal ? "default" : "outline"}
      className="h-11 rounded-xl sm:h-9"
    >
      <Link href={botao.href} onClick={aoAbrir}>
        {botao.rotulo}
      </Link>
    </Button>
  );
}

/** Quanto do limite já foi usado (1 = 100%). */
function BarraDeUso({ uso, tom }: { uso: number; tom: Alerta["tom"] }) {
  const porcento = Math.round(uso * 100);
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`${porcento}% do limite usado`}>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
        <span
          className={cn("block h-full rounded-full", tom === "alta" ? "bg-error" : "bg-warning")}
          style={{ width: `${Math.min(porcento, 100)}%` }}
        />
      </span>
      <b className="text-xs tabular-nums">{porcento}%</b>
    </div>
  );
}

function Quando({ iso }: { iso: string }) {
  const locale = useLocaleDeData();
  const instante = new Date(iso);
  if (Number.isNaN(instante.getTime())) return null;
  return (
    <p className="text-xs text-text-subtle">
      {formatDistanceToNowStrict(instante, { addSuffix: true, locale })}
    </p>
  );
}
