"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { DialogoDaVenda, type DadosDaVenda } from "@/components/vendas/DialogoDaVenda";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { apiClient } from "@/lib/api/client";
import { parcelasVivas } from "@/lib/crm/venda-simples";
import { hoje } from "@/lib/financas/formato";
import type { Venda } from "@/lib/vendas";
import {
  EVENTO_NOVA_VENDA,
  EVENTO_PAGAMENTO_PEDIDO,
  type PedidoDaVendaDaOportunidade,
  type PedidoDeNovaVenda,
} from "@/lib/vendas-cliente";

type Pedido =
  ({ tipo: "nova" } & PedidoDeNovaVenda) | ({ tipo: "oportunidade" } & PedidoDaVendaDaOportunidade);

/**
 * As vendas pedidas por qualquer tela (ver `lib/vendas-cliente.ts`), abertas por cima dela: "Nova
 * venda" (em branco, de um cliente ou de uma oportunidade) e "Editar a venda" (a que já tem
 * parcelas). É um lugar só para lançar e um só para mudar.
 */
export function PagamentoPedidoDaOportunidade() {
  // O número remonta o formulário a cada pedido, mesmo repetido.
  const [aberto, setAberto] = useState<{ n: number; pedido: Pedido } | null>(null);

  useEffect(() => {
    const abrir = (pedido: Pedido) => setAberto((a) => ({ n: (a?.n ?? 0) + 1, pedido }));
    const nova = (e: Event) =>
      abrir({ tipo: "nova", ...(e as CustomEvent<PedidoDeNovaVenda | null>).detail });
    const daOportunidade = (e: Event) => {
      const detalhe = (e as CustomEvent<PedidoDaVendaDaOportunidade | null>).detail;
      if (detalhe?.leadId) abrir({ tipo: "oportunidade", ...detalhe });
    };
    window.addEventListener(EVENTO_NOVA_VENDA, nova);
    window.addEventListener(EVENTO_PAGAMENTO_PEDIDO, daOportunidade);
    return () => {
      window.removeEventListener(EVENTO_NOVA_VENDA, nova);
      window.removeEventListener(EVENTO_PAGAMENTO_PEDIDO, daOportunidade);
    };
  }, []);

  if (!aberto) return null;
  const { n, pedido } = aberto;
  const fechar = () => setAberto(null);
  return pedido.tipo === "nova" ? (
    <RegistrarVenda
      key={n}
      cliente={pedido.cliente}
      hoje={hoje()}
      aoFechar={fechar}
      aoGravar={pedido.aoGravar}
    />
  ) : (
    <VendaDaOportunidade key={n} pedido={pedido} aoFechar={fechar} />
  );
}

function VendaDaOportunidade({
  pedido: { leadId, status, aoGravar },
  aoFechar,
}: {
  pedido: PedidoDaVendaDaOportunidade;
  aoFechar: () => void;
}) {
  const queryClient = useQueryClient();
  const simples = useModeloDeCrm().tipo === "simples";
  const consulta = useQuery({
    queryKey: ["venda-da-oportunidade", leadId, "pedida"],
    // Sempre a do banco: o formulário nasce destes dados.
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: Venda[] } }>(`/api/v1/vendas?lead=${leadId}`)).data
        .vendas[0] ?? null,
  });
  // A gravação recarrega o app inteiro: o formulário aberto continua com a venda que abriu.
  const [venda, setVenda] = useState<Venda | null>(null);
  if (!venda && consulta.data) setVenda(consulta.data);

  const erro = consulta.error;
  useEffect(() => {
    if (!erro) return;
    showApiError(erro);
    aoFechar();
  }, [erro, aoFechar]);

  if (!venda) return null;
  const contato = { contact_id: venda.contact_id, nome: venda.cliente?.nome ?? "" };
  const lancar =
    parcelasVivas(venda).length === 0 &&
    venda.status !== "concluida" &&
    status !== "cancelada" &&
    status !== "recorrencia_encerrada";

  if (lancar) {
    return (
      <RegistrarVenda
        cliente={{ id: contato.contact_id, nome: contato.nome }}
        // Oportunidade já encerrada fica como está: a venda nova abre outra.
        oportunidade={venda.lead_status === "lost" ? undefined : venda}
        modoInicial={
          status === "comprometida" ? "depois" : status === "recorrencia_ativa" ? "mensal" : "pago"
        }
        hoje={hoje()}
        aoFechar={aoFechar}
        aoGravar={aoGravar}
      />
    );
  }
  if (simples && !venda.is_recurring && status !== "cancelada") {
    return (
      <RegistrarVenda
        cliente={{ id: contato.contact_id, nome: contato.nome }}
        venda={venda}
        hoje={hoje()}
        aoFechar={aoFechar}
        aoGravar={aoGravar}
      />
    );
  }
  return (
    <DialogoDaVenda
      venda={venda}
      contatoInicial={contato}
      clientes={[]}
      modo="venda"
      abrirComStatus={status}
      aoFechar={() => {
        aoGravar?.();
        aoFechar();
      }}
      aoSalvar={async (v: DadosDaVenda) => {
        try {
          const { id: _id, contact_id: _c, ...resto } = v;
          await apiClient.patch(`/api/v1/vendas/${venda.id}`, resto);
          await queryClient.invalidateQueries();
          return true;
        } catch (e) {
          showApiError(e);
          return false;
        }
      }}
    />
  );
}
