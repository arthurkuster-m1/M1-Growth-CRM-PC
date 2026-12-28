"use client";

import { useEffect, useState } from "react";

import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { useClienteSimples } from "@/hooks/crm/useClientesSimples";
import { EVENTO_VENDA_DO_CLIENTE, type PedidoDeVendaDoCliente } from "@/lib/vendas-cliente";

/**
 * CRM simples: abre "Registrar venda" de um cliente a partir de qualquer tela (hoje, a Agenda,
 * quando o resultado do compromisso é "Compareceu e comprou").
 */
export function VendaPedidaDoCliente() {
  const [pedido, setPedido] = useState<PedidoDeVendaDoCliente | null>(null);

  useEffect(() => {
    const ouvir = (e: Event) =>
      setPedido((e as CustomEvent<PedidoDeVendaDoCliente>).detail ?? null);
    window.addEventListener(EVENTO_VENDA_DO_CLIENTE, ouvir);
    return () => window.removeEventListener(EVENTO_VENDA_DO_CLIENTE, ouvir);
  }, []);

  return pedido ? (
    <Aberta key={pedido.contactId} pedido={pedido} aoFechar={() => setPedido(null)} />
  ) : null;
}

function Aberta({ pedido, aoFechar }: { pedido: PedidoDeVendaDoCliente; aoFechar: () => void }) {
  const resumo = useClienteSimples(pedido.contactId);
  if (!resumo.data) return null;
  return (
    <RegistrarVenda
      cliente={{ id: pedido.contactId, nome: resumo.data.clientes[0]?.nome ?? pedido.nome }}
      hoje={resumo.data.hoje}
      aoFechar={aoFechar}
    />
  );
}
