"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import type { SituacaoDaPaginaPublica } from "@/app/api/v1/agenda/pagina-publica/route";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { apiClient } from "@/lib/api/client";
import { ArrowSquareOut, Copy, Globe } from "@/lib/ui/icons";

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
  // Só aparece depois da consulta, já no navegador.
  const link = `${window.location.origin}${p.caminho}`;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copiado.");
    } catch {
      toast.error("Não consegui copiar. Segure o dedo no link para copiar.");
    }
  };

  return (
    <section
      data-testid="cartao-da-pagina-publica"
      className="grid gap-4 rounded-3xl border border-border bg-card p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Globe size={22} weight="bold" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">Página de agendamento</h2>
            <p className="text-sm text-muted-foreground">
              {p.ativa
                ? `No ar: quem tem o link marca sozinho. ${p.servicos === 1 ? "Aparece 1 serviço" : `Aparecem ${p.servicos} serviços`}; para tirar um, desligue-o em "Configurar a agenda".`
                : "Um link para o cliente marcar sozinho. Mostra os serviços, os preços e o nome dos profissionais."}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant={p.ativa ? "outline" : "default"}
          className="h-11 shrink-0 rounded-full px-5"
          disabled={trocar.isPending}
          onClick={() => trocar.mutate(!p.ativa)}
        >
          {p.ativa ? "Tirar do ar" : "Colocar no ar"}
        </Button>
      </div>
      {p.servicos === 0 ? (
        <p className="rounded-xl bg-warning-bg px-3 py-2.5 text-sm text-warning-fg">
          Nenhum serviço aparece na página ainda. Crie um serviço e um profissional com horários em
          &quot;Configurar a agenda&quot;.
        </p>
      ) : null}
      {p.ativa ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 rounded-xl border border-border px-3 py-2.5 text-base break-all select-all">
            {link}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              className="h-11 gap-2 rounded-full px-5"
              onClick={() => void copiar()}
            >
              <Copy size={16} aria-hidden />
              Copiar link
            </Button>
            <Button asChild variant="outline" className="h-11 gap-2 rounded-full px-5">
              <a href={p.caminho} target="_blank" rel="noopener">
                <ArrowSquareOut size={16} aria-hidden />
                Abrir
              </a>
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
