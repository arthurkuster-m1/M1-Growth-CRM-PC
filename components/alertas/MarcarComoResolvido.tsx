"use client";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useUpdateInboxItem } from "@/hooks/ai/useAgentInbox";
import { Check } from "@/lib/ui/icons";

/** Encerra o aviso da Central para a equipe toda (ocultar, com o X, é só para quem ocultou). */
export function MarcarComoResolvido({ id }: { id: string }) {
  const atualizar = useUpdateInboxItem();
  return (
    <Button
      size="sm"
      variant="outline"
      className="h-11 rounded-xl sm:h-9"
      disabled={atualizar.isPending}
      onClick={() =>
        atualizar.mutate(
          { id, status: "resolved" },
          { onError: () => toast.error("Não foi possível resolver este alerta. Tente de novo.") },
        )
      }
    >
      <Check size={14} aria-hidden />
      Marcar como resolvido
    </Button>
  );
}
