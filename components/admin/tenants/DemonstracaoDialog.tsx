"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";

interface Criada {
  id: string;
  slug: string;
  nome: string;
}

/** Cria (ou refaz) a empresa de demonstração do plano Essencial, com dados fictícios. */
export function DemonstracaoDialog({
  aberto,
  aoFechar,
}: {
  aberto: boolean;
  aoFechar: () => void;
}) {
  const qc = useQueryClient();
  const [jaExiste, setJaExiste] = useState(false);
  const montar = useMutation({
    mutationFn: async (refazer: boolean) =>
      (await apiClient.post<{ data: Criada }>("/api/v1/admin/tenants/demonstracao", { refazer }))
        .data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin"] }),
    onError: (erro) => {
      if (erro instanceof ApiError && erro.code === "ja_existe") setJaExiste(true);
      else showApiError(erro);
    },
  });
  const criada = montar.data;
  const fechar = () => {
    if (montar.isPending) return;
    aoFechar();
    setJaExiste(false);
    montar.reset();
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && fechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {criada
              ? "Demonstração pronta"
              : jaExiste
                ? "Refazer a demonstração?"
                : "Empresa de demonstração"}
          </DialogTitle>
          <DialogDescription>
            {criada
              ? `Escolha "${criada.nome}" no seletor de empresas para entrar nela.`
              : jaExiste
                ? "Ela já existe. Refazer apaga tudo o que foi mudado nela, tira quem você convidou e monta de novo com as datas de hoje. Nenhuma outra empresa é tocada."
                : "Cria uma barbearia de exemplo no plano Essencial, com clientes, agenda, conversas e site inventados. Nenhuma mensagem é enviada."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          {criada ? (
            <>
              <Button asChild variant="outline" className="min-h-11">
                <Link href={`/site/${criada.slug}`} target="_blank">
                  Ver o site
                </Link>
              </Button>
              {/* Recarrega a página: o seletor de empresas é montado no servidor. */}
              <Button className="min-h-11" onClick={() => window.location.assign("/app/inicio")}>
                Ir para o app
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                className="min-h-11"
                onClick={fechar}
                disabled={montar.isPending}
              >
                Cancelar
              </Button>
              <Button
                className="min-h-11"
                variant={jaExiste ? "destructive" : "default"}
                onClick={() => montar.mutate(jaExiste)}
                disabled={montar.isPending}
              >
                {montar.isPending ? "Montando..." : jaExiste ? "Apagar e refazer" : "Criar"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
