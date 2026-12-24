"use client";

import { useState } from "react";

import { AbasDeCliente } from "@/components/agencia/AbasDeCliente";
import { ClienteDaAgenciaProvider } from "@/components/agencia/ClienteDaAgenciaProvider";
import { DashboardsClient } from "@/components/dashboards/DashboardsClient";
import { useT } from "@/hooks/i18n/useT";

/**
 * Os DASHBOARDS de qualquer cliente com troca rápida: os botões trocam o cliente na hora (sem
 * recarregar e sem entrar no perfil dele); o período e o painel escolhidos continuam os mesmos.
 */
export function DashboardsDaAgencia({
  clientes,
  inicial,
  painelInicial,
}: {
  clientes: readonly { id: string; name: string; cor: string; logo_url?: string | null }[];
  inicial: string;
  painelInicial?: string;
}) {
  const t = useT();
  const [id, setId] = useState(
    clientes.some((c) => c.id === inicial) ? inicial : (clientes[0]?.id ?? ""),
  );
  const cliente = clientes.find((c) => c.id === id) ?? clientes[0];
  if (!cliente)
    return <p className="text-sm text-muted-foreground">{t("Nenhum cliente disponível.")}</p>;
  return (
    <div className="grid gap-3">
      <AbasDeCliente clientes={clientes} valor={cliente.id} aoEscolher={setId} />
      <ClienteDaAgenciaProvider key={cliente.id} cliente={cliente}>
        <DashboardsClient
          empresa={cliente.name}
          logoUrl={cliente.logo_url}
          painelInicial={painelInicial}
        />
      </ClienteDaAgenciaProvider>
    </div>
  );
}
