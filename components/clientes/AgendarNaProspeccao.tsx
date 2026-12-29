"use client";

import { FormularioDeNovoCompromisso } from "@/components/agenda/FormularioDeNovoCompromisso";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/auth/AuthProvider";

/**
 * "Fazer agendamento" no Modo prospecção: o mesmo formulário da Agenda, por cima do lead da vez, já
 * com o cliente e o negócio dele escolhidos. Marcou, volta para a prospecção no mesmo lugar.
 */
export function AgendarNaProspeccao({
  contactId,
  leadId,
  conversationId,
  aoMarcar,
  aoFechar,
}: {
  contactId: string;
  leadId: string;
  conversationId: string | null;
  /** O dia (AAAA-MM-DD, no fuso da empresa) do compromisso marcado. */
  aoMarcar: (dia: string) => void;
  aoFechar: () => void;
}) {
  const { user } = useAuth();
  return (
    <Dialog open onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent
        data-testid="agendar-na-prospeccao"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-3xl grid-cols-[minmax(0,1fr)] gap-0 overflow-x-hidden overflow-y-auto rounded-3xl bg-background p-0 sm:rounded-3xl"
      >
        <DialogTitle className="sr-only">Fazer agendamento</DialogTitle>
        <DialogDescription className="sr-only">
          Marque o dia e o horário com este cliente
        </DialogDescription>
        <FormularioDeNovoCompromisso
          inicial={{ contactId, leadId, conversationId }}
          usuarioId={user.id}
          aoCancelar={aoFechar}
          aoCriar={(_id, dia) => aoMarcar(dia)}
        />
      </DialogContent>
    </Dialog>
  );
}
