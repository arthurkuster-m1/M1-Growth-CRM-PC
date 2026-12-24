"use client";

import { useState } from "react";

import { AbasDeCliente } from "@/components/agencia/AbasDeCliente";
import { ClienteDaAgenciaProvider } from "@/components/agencia/ClienteDaAgenciaProvider";
import { CronogramaDoCliente } from "@/components/marketing/cronograma/CronogramaDoCliente";
import { useT } from "@/hooks/i18n/useT";

export interface ClienteDoCronograma {
  id: string;
  name: string;
  cor: string;
}

/**
 * O cronograma e as tarefas da semana de TODOS os clientes numa tela: escolhe-se o cliente nos
 * botões (a troca é instantânea, sem recarregar e sem entrar no perfil dele) e edita-se no lugar.
 */
export function CronogramaDaAgencia({
  clientes,
  inicial,
}: {
  clientes: readonly ClienteDoCronograma[];
  inicial: string;
}) {
  const t = useT();
  const [id, setId] = useState(
    clientes.some((c) => c.id === inicial) ? inicial : (clientes[0]?.id ?? ""),
  );
  const cliente = clientes.find((c) => c.id === id) ?? clientes[0];
  if (!cliente)
    return <p className="text-sm text-muted-foreground">{t("Nenhum cliente disponível.")}</p>;
  return (
    <div className="grid grid-cols-1 gap-4">
      <AbasDeCliente clientes={clientes} valor={cliente.id} aoEscolher={setId} />
      <ClienteDaAgenciaProvider key={cliente.id} cliente={cliente}>
        <CronogramaDoCliente />
      </ClienteDaAgenciaProvider>
    </div>
  );
}
