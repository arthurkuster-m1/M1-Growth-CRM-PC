"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function ConfirmarExclusao({
  nome,
  aberta,
  onFechar,
  onConfirmar,
}: {
  nome: string;
  aberta: boolean;
  onFechar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <AlertDialog open={aberta} onOpenChange={(a) => !a && onFechar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir “{nome}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Ela para de funcionar e o histórico de execuções some junto. Não dá para desfazer. Se
            quiser só parar, desligue.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirmar}>Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
