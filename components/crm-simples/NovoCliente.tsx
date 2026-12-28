"use client";

import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { telefoneE164 } from "@/components/leads/FichaDoLead";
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
import { useRecarregarOCrmSimples } from "@/hooks/crm/useClientesSimples";
import { apiClient } from "@/lib/api/client";
import { ApiError } from "@/lib/api/types";
import { proximoTelefone } from "@/lib/contacts/mascara-de-telefone";

export interface ClienteEscolhido {
  id: string;
  nome: string;
}

/**
 * Cria o cliente com o nome (e o telefone, se houver). Telefone que já é de alguém não duplica:
 * devolve a pessoa que já estava na lista.
 */
export async function criarCliente(nome: string, telefone: string): Promise<ClienteEscolhido> {
  const fone = telefoneE164(telefone);
  try {
    const r = await apiClient.post<{ data: { contact: { id: string } } }>("/api/v1/contacts", {
      name: nome.trim(),
      source: "manual",
      ...(fone ? { phone_number: fone } : {}),
    });
    return { id: r.data.contact.id, nome: nome.trim() };
  } catch (e) {
    const existente = e instanceof ApiError ? e.details?.contact_id : undefined;
    if (e instanceof ApiError && e.code === "contact_exists" && typeof existente === "string") {
      toast.info("Este telefone já é de um cliente da lista. Usei o cadastro que já existia.");
      return { id: existente, nome: nome.trim() };
    }
    throw e;
  }
}

/** Nome e telefone de quem ainda não está na lista (usado também dentro da venda). */
export function CamposDoCliente({
  nome,
  telefone,
  aoMudar,
}: {
  nome: string;
  telefone: string;
  aoMudar: (v: { nome: string; telefone: string }) => void;
}) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="cliente-nome">Nome</Label>
        <Input
          id="cliente-nome"
          value={nome}
          maxLength={200}
          autoComplete="off"
          onChange={(e) => aoMudar({ nome: e.target.value, telefone })}
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="cliente-telefone">WhatsApp (opcional)</Label>
        <Input
          id="cliente-telefone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="(11) 99999-9999"
          value={telefone}
          onChange={(e) => aoMudar({ nome, telefone: proximoTelefone(telefone, e.target.value) })}
        />
      </div>
    </>
  );
}

export function NovoCliente({
  aberto,
  aoFechar,
  aoCriar,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoCriar: (cliente: ClienteEscolhido) => void;
}) {
  const recarregar = useRecarregarOCrmSimples();
  const [dados, setDados] = useState({ nome: "", telefone: "" });
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (dados.nome.trim().length < 2 || salvando) return;
    setSalvando(true);
    try {
      const cliente = await criarCliente(dados.nome, dados.telefone);
      await recarregar();
      setDados({ nome: "", telefone: "" });
      aoCriar(cliente);
    } catch (e) {
      showApiError(e);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => (!v ? aoFechar() : undefined)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo cliente</DialogTitle>
          <DialogDescription>
            Só o nome já basta. Com o WhatsApp, a conversa dele aparece ligada ao cadastro.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void salvar();
          }}
        >
          <CamposDoCliente {...dados} aoMudar={setDados} />
          <Button
            type="submit"
            className="min-h-11 w-full"
            disabled={salvando || dados.nome.trim().length < 2}
          >
            {salvando ? "Salvando…" : "Salvar cliente"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
