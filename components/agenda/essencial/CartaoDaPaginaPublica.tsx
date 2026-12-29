"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { SituacaoDaPaginaPublica } from "@/app/api/v1/agenda/pagina-publica/route";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { CartaoDoLink } from "@/components/site/CartaoDoLink";
import { apiClient } from "@/lib/api/client";

import { Estado } from "./Partes";

const ROTA = "/api/v1/agenda/pagina-publica";

/** Ligar a página pública de agendamento e copiar o link para mandar aos clientes. */
export function CartaoDaPaginaPublica() {
  const qc = useQueryClient();
  const consulta = useQuery({
    // Dentro de "agenda": mudar serviço ou horário atualiza a contagem.
    queryKey: ["agenda", "essencial", "pagina-publica"],
    queryFn: async () => (await apiClient.get<{ data: SituacaoDaPaginaPublica }>(ROTA)).data,
  });
  const trocar = useMutation({
    mutationFn: (ativa: boolean) => apiClient.patch(ROTA, { ativa }),
    onSuccess: async (_r, ativa) => {
      await qc.invalidateQueries({ queryKey: ["agenda", "essencial", "pagina-publica"] });
      toast.success(ativa ? "Página no ar." : "Página fora do ar.");
    },
    onError: showApiError,
  });
  const p = consulta.data;
  if (!p)
    return (
      <Estado
        carregando={consulta.isPending}
        erro={consulta.isError}
        aoTentar={() => void consulta.refetch()}
        vazio={null}
      >
        {null}
      </Estado>
    );

  return (
    <CartaoDoLink
      data-testid="cartao-da-pagina-publica"
      titulo="Página de agendamento"
      texto={
        p.ativa
          ? `No ar: quem tem o link marca sozinho. ${p.servicos === 1 ? "Aparece 1 serviço" : `Aparecem ${p.servicos} serviços`}; para tirar um, desligue-o em "Configurar a agenda".`
          : "Um link para o cliente marcar sozinho. Mostra os serviços, os preços e o nome dos profissionais."
      }
      ativa={p.ativa}
      caminho={p.caminho}
      trocando={trocar.isPending}
      aoTrocar={(ativa) => trocar.mutate(ativa)}
    >
      {p.servicos === 0 ? (
        <p className="rounded-xl bg-warning-bg px-3 py-2.5 text-sm text-warning-fg">
          Nenhum serviço aparece na página ainda. Crie um serviço e um profissional com horários em
          &quot;Configurar a agenda&quot;.
        </p>
      ) : null}
    </CartaoDoLink>
  );
}
