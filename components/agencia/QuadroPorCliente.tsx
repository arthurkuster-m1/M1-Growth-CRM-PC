"use client";

import { useState, type ReactNode } from "react";

import { AbasDeCliente, type ClienteDaAba } from "@/components/agencia/AbasDeCliente";
import { EmbutidoDoCliente } from "@/components/agencia/EmbutidoDoCliente";
import { TagDoCliente } from "@/components/agencia/TagDoCliente";

const RESUMO = "resumo";
const TODOS = "todos";

/**
 * A tela de um módulo, UM cliente por vez: só o escolhido é carregado, e por isso abre rápido com muitos clientes.
 * "Todos juntos" continua existindo para comparar lado a lado, e é a única que carrega todos.
 */
export function QuadroPorCliente({
  clientes,
  inicial,
  caminho,
  titulo,
  resumo,
  acoes = {},
}: {
  clientes: readonly ClienteDaAba[];
  /** O `?cliente=` da URL. */
  inicial?: string;
  /** A página do cliente que abre no quadro (ex.: `/app/conteudo/calendario`). */
  caminho: string;
  titulo: string;
  /** A primeira aba, quando a tela tem uma visão de todos os clientes. */
  resumo?: { rotulo: string; conteudo: ReactNode };
  /** O que aparece ao lado do nome do cliente (id do cliente → controle). */
  acoes?: Record<string, ReactNode>;
}) {
  const [valor, setValor] = useState(
    inicial === TODOS || clientes.some((c) => c.id === inicial)
      ? inicial!
      : resumo
        ? RESUMO
        : clientes[0]!.id,
  );
  // O seletor do topo pode ter tirado da tela o cliente que estava aberto.
  const vale =
    valor === TODOS || (valor === RESUMO && resumo) || clientes.some((c) => c.id === valor);
  const atual = vale ? valor : resumo ? RESUMO : clientes[0]!.id;
  const naTela = atual === TODOS ? clientes : clientes.filter((c) => c.id === atual);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <AbasDeCliente
        clientes={clientes}
        valor={atual}
        aoEscolher={setValor}
        antes={resumo ? [{ id: RESUMO, rotulo: resumo.rotulo }] : []}
        depois={clientes.length > 1 ? [{ id: TODOS, rotulo: "Todos juntos" }] : []}
      />
      {atual === RESUMO ? resumo?.conteudo : null}
      {naTela.map((c) => (
        <section
          key={c.id}
          aria-label={c.name}
          className="grid min-w-0 gap-3 rounded-2xl border bg-card p-2 shadow-sm sm:p-3"
        >
          {atual === TODOS || acoes[c.id] ? (
            <header className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
              <h2>
                <TagDoCliente nome={c.name} cor={c.cor} grande />
              </h2>
              {acoes[c.id]}
            </header>
          ) : null}
          <EmbutidoDoCliente
            key={caminho}
            caminho={caminho}
            clienteId={c.id}
            titulo={`${titulo} · ${c.name}`}
          />
        </section>
      ))}
    </div>
  );
}
