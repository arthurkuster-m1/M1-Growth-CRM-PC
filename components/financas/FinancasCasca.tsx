"use client";

import { Suspense, useEffect, useRef, type ReactNode } from "react";

import {
  FinancasProvider,
  gerarRecorrentes,
  sincronizarReservas,
  useFinancas,
} from "@/lib/financas/dados";
import { Warning } from "@/lib/ui/icons";

import { Badge, Card, DialogosHost, Skeleton, ToastProvider } from "./kit";
import { AvisoDaMeta } from "./telas/MetaCobrancas";

/**
 * Ao abrir as Finanças: cria os previstos dos recorrentes que faltam e recalcula as reservas de gasto (o mês
 * novo já nasce com os previstos dele). Falhar aqui não atrapalha ninguém: fica para a próxima abertura.
 */
function AoAbrir() {
  const { carregando, erro, faltaMigration, recarregar } = useFinancas();
  const pronto = !carregando && !erro && !faltaMigration;
  const feito = useRef(false);
  useEffect(() => {
    if (!pronto || feito.current) return;
    feito.current = true;
    void Promise.allSettled([gerarRecorrentes(), sincronizarReservas()]).then(([criados]) => {
      if (criados.status === "fulfilled" && criados.value > 0) recarregar();
    });
  }, [pronto, recarregar]);
  return null;
}

/** Só deixa as telas abrirem quando as contas e categorias chegaram (ou diz o que fazer se não). */
function Porteiro({ children }: { children: ReactNode }) {
  const { carregando, erro, faltaMigration } = useFinancas();
  if (carregando)
    return (
      <Card>
        <Skeleton h={256} />
      </Card>
    );
  if (faltaMigration) {
    return (
      <Card>
        <Badge tone="warning">
          <Warning size={14} />O banco ainda não recebeu a atualização das Finanças. Peça para
          aplicá-la na VPS.
        </Badge>
      </Card>
    );
  }
  if (erro) {
    return (
      <Card>
        <Badge tone="error">
          <Warning size={14} />
          Não foi possível carregar as Finanças: {erro}
        </Badge>
      </Card>
    );
  }
  return <>{children}</>;
}

/**
 * A casca das Finanças: o visual da família (`.fi-raiz`), o provedor de contas/categorias e os avisos.
 * As telas moram dentro dela, cada uma com a sua capa; a navegação entre elas é o toggle "Financeiro" do
 * menu lateral (`lib/navigation/menu-das-financas.ts`).
 */
export function FinancasCasca({ children }: { children: ReactNode }) {
  return (
    <div
      className="fi-raiz mx-auto w-full max-w-[1800px] py-2 sm:px-8 sm:py-6 2xl:px-12"
      data-testid="financas"
    >
      <FinancasProvider>
        <ToastProvider>
          <div className="fi-pilha">
            <AvisoDaMeta />
            <Suspense fallback={null}>
              <Porteiro>{children}</Porteiro>
            </Suspense>
          </div>
          <AoAbrir />
          <DialogosHost />
        </ToastProvider>
      </FinancasProvider>
    </div>
  );
}
