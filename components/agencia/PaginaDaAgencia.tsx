import type { ReactNode } from "react";

import { SeletorDeClientes, type OpcaoDeCliente } from "@/components/agencia/SeletorDeClientes";
import { Capa } from "@/components/marketing/Capa";
import type { TomDaCapa } from "@/lib/marketing/modulos";

/** O molde das páginas do Modo agência: uma capa baixa, com os clientes à direita, e a tela toda para o trabalho. */
export function PaginaDaAgencia({
  tom,
  icone,
  titulo,
  descricao,
  seletor,
  children,
}: {
  tom: TomDaCapa;
  icone: ReactNode;
  titulo: string;
  descricao: string;
  seletor?: { clientes: readonly OpcaoDeCliente[]; selecionados: readonly string[] };
  children: ReactNode;
}) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4 p-3 sm:p-5">
      <Capa tom={tom} icone={null} className="rounded-3xl">
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 p-5 sm:px-8 sm:py-6">
          <div className="flex min-w-0 items-center gap-4">
            <span
              aria-hidden
              className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20 max-sm:hidden [&>svg]:size-8"
            >
              {icone}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wider uppercase opacity-85">
                Modo agência
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{titulo}</h1>
              <p className="mt-1 max-w-2xl text-sm opacity-90">{descricao}</p>
            </div>
          </div>
          {seletor ? <SeletorDeClientes naCapa {...seletor} /> : null}
        </div>
      </Capa>
      {children}
    </div>
  );
}
