"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDeleteTenant } from "@/hooks/useDeleteTenant";
import { useT } from "@/hooks/i18n/useT";

interface DeleteTenantDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  organizationName: string;
}

/** Exclusão definitiva: só habilita o botão quando a pessoa digita o nome da empresa. */
export function DeleteTenantDialog({
  open,
  onClose,
  organizationId,
  organizationName,
}: DeleteTenantDialogProps) {
  const t = useT();
  const router = useRouter();
  const [nome, setNome] = useState("");
  const excluir = useDeleteTenant();
  const confere = nome.trim().toLowerCase() === organizationName.trim().toLowerCase();

  function fechar() {
    setNome("");
    onClose();
  }

  function confirmar() {
    if (!confere) return;
    excluir.mutate(
      { id: organizationId, confirmName: nome.trim() },
      {
        onSuccess: () => {
          fechar();
          router.push("/admin/tenants");
          router.refresh();
        },
      },
    );
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(aberto) => {
        if (!aberto) fechar();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("Excluir empresa")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t(
              "Isto apaga a empresa e TUDO dela: contatos, conversas, funis, tarefas, campanhas e todo o histórico. Os usuários que só existiam nela também perdem a conta. Não tem como desfazer. Se for só pausar, use Suspender empresa.",
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 py-2">
          <Label htmlFor="delete-tenant-name" className="text-sm">
            {t("Para confirmar, digite o nome da empresa:")}{" "}
            <strong className="font-semibold">{organizationName}</strong>
          </Label>
          <Input
            id="delete-tenant-name"
            className="h-11 text-base"
            autoComplete="off"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel onClick={fechar}>{t("Cancelar")}</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={confirmar}
            disabled={!confere || excluir.isPending}
          >
            {excluir.isPending ? t("Excluindo...") : t("Excluir para sempre")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
