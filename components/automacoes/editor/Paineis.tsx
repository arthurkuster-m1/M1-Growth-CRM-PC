"use client";

import { useContext, useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { buscarLeadPorNome } from "@/hooks/automacoes/useAutomacoes";
import type { AlvoDoGatilho } from "@/lib/automation/leads-do-gatilho";
import { chaveDoItem, type ItemDoTeste, type ItemNaSaida } from "@/lib/automation/teste-no-editor";
import {
  variaveisDoLead,
  variaveisDoPasso,
  type FotoDoLead,
  type Variavel,
} from "@/lib/automation/variaveis";
import { CaretLeft, CaretRight, MagnifyingGlass, Warning } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { DadosDoLead, Grupo, ListaDeVariaveis, nomeDoLead, UsarVariavel } from "../Dados";

export interface PassoAnterior {
  id: string;
  /** O tipo que `variaveisDoPasso` conhece: a ação, quando é uma ação do CRM. */
  tipo: string;
  titulo: string;
  executado: boolean;
}

/** Entrada: quem chega neste passo e que dados dá para usar, do lead e de cada passo anterior. */
export function PainelDeEntrada({
  itens,
  anteriores,
  pulados,
  rotulos,
  desmarcados,
  onMarcar,
  buscando,
  onBuscarLeads,
}: {
  itens: readonly ItemDoTeste[];
  anteriores: readonly PassoAnterior[];
  pulados: readonly string[];
  rotulos: Readonly<Record<string, string>>;
  desmarcados: ReadonlySet<string>;
  onMarcar: (chave: string, sim: boolean) => void;
  buscando: boolean;
  onBuscarLeads: () => void;
}) {
  const onUsar = useContext(UsarVariavel);
  const [indice, setIndice] = useState(0);
  const i = Math.min(indice, Math.max(0, itens.length - 1));
  const item = itens[i] ?? null;
  const comDados = anteriores
    .map((p) => ({ ...p, variaveis: variaveisDoPasso(p, item?.passos[p.id] ?? null) }))
    .filter((p) => p.variaveis.length > 0);

  return (
    <div className="space-y-3" data-testid="painel-entrada">
      {item ? (
        <>
          <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0"
              aria-label="Lead anterior"
              disabled={i === 0}
              onClick={() => setIndice(i - 1)}
            >
              <CaretLeft size={16} aria-hidden />
            </Button>
            <div className="min-w-0 flex-1 text-center text-sm">
              <p className="truncate font-medium">{nomeDoLead(item.foto)}</p>
              <p className="text-muted-foreground">
                {i + 1} de {itens.length}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0"
              aria-label="Próximo lead"
              disabled={i >= itens.length - 1}
              onClick={() => setIndice(i + 1)}
            >
              <CaretRight size={16} aria-hidden />
            </Button>
          </div>
          <Grupo
            titulo="Leads que vão passar por aqui"
            detalhe={`${itens.length - itens.filter((x) => desmarcados.has(chaveDoItem(x))).length} de ${itens.length} escolhidos`}
          >
            <ul className="max-h-56 overflow-y-auto">
              {itens.map((x) => (
                <li key={chaveDoItem(x)}>
                  <Escolha
                    foto={x.foto}
                    marcado={!desmarcados.has(chaveDoItem(x))}
                    onMudar={(sim) => onMarcar(chaveDoItem(x), sim)}
                  />
                </li>
              ))}
            </ul>
          </Grupo>
        </>
      ) : (
        <div className="space-y-3 rounded-xl border border-border bg-card p-3">
          <p className="text-sm">
            Busque os leads do gatilho para ver os dados reais que chegam a este passo.
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            disabled={buscando}
            onClick={onBuscarLeads}
          >
            {buscando ? "Buscando…" : "Buscar leads"}
          </Button>
        </div>
      )}

      {item && pulados.length > 0 && (
        <p className="rounded-xl bg-info-bg p-3 text-sm text-info-fg">
          {pulados.length === 1 ? "O passo" : "Os passos"} {pulados.map((p) => `«${p}»`).join(", ")}{" "}
          ainda não {pulados.length === 1 ? "foi executado" : "foram executados"}: os dados passaram
          direto.
        </p>
      )}

      {onUsar && (
        <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground">
          Clique em um dado para usar no texto do passo.
        </p>
      )}
      <Grupo titulo="Dados do lead" aberto>
        <ListaDeVariaveis
          variaveis={variaveisDoLead(item?.foto ?? null, rotulos)}
          onUsar={onUsar}
        />
      </Grupo>
      {comDados.map((p) => (
        <Grupo
          key={p.id}
          titulo={p.titulo}
          detalhe={p.executado ? undefined : "Ainda não executado"}
          aberto
        >
          <ListaDeVariaveis variaveis={p.variaveis} onUsar={onUsar} />
        </Grupo>
      ))}
    </div>
  );
}

export function Escolha({
  foto,
  marcado,
  onMudar,
}: {
  foto: FotoDoLead;
  marcado: boolean;
  onMudar: (sim: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-1 hover:bg-secondary/60">
      <input
        type="checkbox"
        checked={marcado}
        onChange={(e) => onMudar(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-primary"
      />
      <span className="min-w-0 text-sm">
        <span className="block truncate font-medium">{nomeDoLead(foto)}</span>
        <span className="block truncate text-muted-foreground">
          {[foto.nome ? foto.telefone : null, foto.etapa].filter(Boolean).join(", ") ||
            "Sem telefone"}
        </span>
      </span>
    </label>
  );
}

const RESULTADO = {
  ok: { rotulo: "Feito", cor: "bg-success-bg text-success-fg" },
  pulou: { rotulo: "Pulou", cor: "bg-warning-bg text-warning-fg" },
  falhou: { rotulo: "Falhou", cor: "bg-error-bg text-error-fg" },
} as const;

/** Saída: o que o passo entregou para cada lead, pronto para o próximo. */
export function PainelDeSaida({
  itens,
  gatilho,
  aproximado = false,
  cortado = false,
  variaveisDo,
  ramoDo,
  vazio,
}: {
  itens: readonly ItemNaSaida[] | null;
  gatilho: boolean;
  aproximado?: boolean;
  cortado?: boolean;
  variaveisDo: (i: ItemNaSaida) => Variavel[];
  ramoDo: (i: ItemNaSaida) => string | null;
  vazio: string;
}) {
  if (!itens) {
    return (
      <p className="rounded-xl border border-border bg-card p-3 text-sm" data-testid="painel-saida">
        {vazio}
      </p>
    );
  }
  const problemas = itens.filter((i) => i.resultado !== "ok").length;
  return (
    <div className="space-y-3" data-testid="painel-saida">
      <div className="rounded-xl border border-border bg-card p-3 text-sm">
        <p className="font-medium">
          {itens.length === 0
            ? "Nenhum lead encontrado"
            : `${itens.length}${cortado ? " primeiros" : ""} ${itens.length === 1 ? "lead" : "leads"}`}
        </p>
        <p className="text-muted-foreground">
          {itens.length === 0
            ? "Ninguém cumpre este gatilho agora. Confira as condições."
            : problemas > 0
              ? `${problemas} ${problemas === 1 ? "não saiu" : "não saíram"} como esperado. Abra para ver o motivo.`
              : gatilho
                ? "É quem segue para o próximo passo."
                : "Prontos para o próximo passo."}
        </p>
        {aproximado && itens.length > 0 && (
          <p className="mt-2 text-info-fg">
            Este gatilho depende da hora em que acontece. A lista mostra os casos mais recentes.
          </p>
        )}
      </div>
      {itens.map((i) => {
        const ramo = ramoDo(i);
        const produziu = variaveisDo(i).filter((v) => v.valor);
        return (
          <Grupo
            key={chaveDoItem(i)}
            titulo={
              <span className="flex items-center gap-2">
                {!gatilho && (
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold",
                      RESULTADO[i.resultado].cor,
                    )}
                  >
                    {ramo ?? RESULTADO[i.resultado].rotulo}
                  </span>
                )}
                <span className="truncate">{nomeDoLead(i.foto)}</span>
              </span>
            }
            detalhe={gatilho ? (i.foto.telefone ?? "Sem telefone") : (i.explicacao ?? undefined)}
          >
            {i.explicacao && (
              <p className="flex gap-2 p-2 text-sm">
                <Warning size={16} aria-hidden className="mt-0.5 shrink-0 text-warning-fg" />
                {i.explicacao}
              </p>
            )}
            {produziu.length > 0 && <ListaDeVariaveis variaveis={produziu} />}
            <DadosDoLead foto={i.foto} />
          </Grupo>
        );
      })}
    </div>
  );
}

/** Procurar qualquer lead, para testar com quem se quer (o próprio número, por exemplo). */
export function BuscarLead({
  automacaoId,
  onEscolher,
}: {
  automacaoId: string;
  onEscolher: (alvo: AlvoDoGatilho) => void;
}) {
  const [texto, setTexto] = useState("");
  const [achados, setAchados] = useState<AlvoDoGatilho[] | null>(null);
  const [buscando, setBuscando] = useState(false);

  const buscar = async () => {
    if (texto.trim().length < 2 || buscando) return;
    setBuscando(true);
    try {
      setAchados((await buscarLeadPorNome(automacaoId, texto.trim())).alvos);
    } catch (e) {
      showApiError(e);
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-3">
      <label htmlFor="buscar-lead" className="block text-sm font-medium">
        Incluir outro lead
      </label>
      <div className="flex gap-2">
        <Input
          id="buscar-lead"
          value={texto}
          placeholder="Nome ou telefone"
          className="h-11 min-w-0 flex-1 text-base"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            void buscar();
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label="Buscar lead"
          disabled={buscando || texto.trim().length < 2}
          onClick={() => void buscar()}
        >
          <MagnifyingGlass size={18} aria-hidden />
        </Button>
      </div>
      {achados && (
        <ul className="max-h-48 overflow-y-auto">
          {achados.length === 0 && (
            <li className="p-2 text-sm text-muted-foreground">Nenhum lead com este nome.</li>
          )}
          {achados.map((a) => (
            <li key={chaveDoItem(a)}>
              <button
                type="button"
                className="min-h-11 w-full rounded-lg px-2 py-1 text-left text-sm hover:bg-secondary"
                onClick={() => {
                  onEscolher(a);
                  setAchados(null);
                  setTexto("");
                }}
              >
                <span className="block truncate font-medium">{nomeDoLead(a.foto)}</span>
                <span className="block truncate text-muted-foreground">
                  {a.foto.telefone ?? "Sem telefone"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
