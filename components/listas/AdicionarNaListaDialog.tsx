"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEscritaDeListas, useListas } from "@/hooks/automacoes/useListas";
import { apiClient } from "@/lib/api/client";

/** Do CRM: os clientes selecionados entram numa lista manual (que pode nascer aqui). */
export function AdicionarNaListaDialog({
  contatoIds,
  onFechar,
  onPronto,
}: {
  contatoIds: string[];
  onFechar: () => void;
  onPronto: () => void;
}) {
  const listas = useListas();
  const [nome, setNome] = useState("");
  const manuais = (listas.data ?? []).filter((l) => l.tipo === "manual");

  const adicionar = useEscritaDeListas(async (listaId: string | null) => {
    if (listaId) {
      await apiClient.post(`/api/v1/listas/${listaId}/contatos`, { contact_ids: contatoIds });
    } else {
      await apiClient.post("/api/v1/listas", {
        tipo: "manual",
        nome: nome.trim(),
        contact_ids: contatoIds,
      });
    }
  });
  const enviar = (listaId: string | null) =>
    adicionar.mutate(listaId, {
      onSuccess: () => {
        toast.success("Clientes adicionados à lista");
        onPronto();
      },
    });

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar à lista</DialogTitle>
          <DialogDescription>
            {contatoIds.length === 1
              ? "1 cliente selecionado."
              : `${contatoIds.length} clientes selecionados.`}
          </DialogDescription>
        </DialogHeader>
        {listas.isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando listas…</p>
        ) : (
          manuais.length > 0 && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {manuais.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left hover:bg-secondary"
                    disabled={adicionar.isPending}
                    onClick={() => enviar(l.id)}
                  >
                    <span className="truncate">{l.nome}</span>
                    <span className="shrink-0 text-sm text-muted-foreground">{l.total}</span>
                  </button>
                </li>
              ))}
            </ul>
          )
        )}
        <div className="space-y-2">
          <Label htmlFor="nova-lista">Ou crie uma lista nova</Label>
          <Input
            id="nova-lista"
            value={nome}
            maxLength={120}
            className="h-11 text-base"
            placeholder="Nome da lista"
            onChange={(e) => setNome(e.target.value)}
          />
          <Button
            type="button"
            className="h-11 w-full"
            disabled={!nome.trim() || adicionar.isPending}
            onClick={() => enviar(null)}
          >
            Criar e adicionar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
