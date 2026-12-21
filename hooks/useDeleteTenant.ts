"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { useT } from "@/hooks/i18n/useT";

export interface DeleteTenantPayload {
  id: string;
  confirmName: string;
}

/** Exclui a empresa de vez (sem volta). O servidor confere o nome digitado. */
export function useDeleteTenant() {
  const t = useT();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, confirmName }: DeleteTenantPayload) =>
      apiClient.delete<{ deleted: boolean }>(`/api/v1/admin/tenants/${id}`, {
        confirm_name: confirmName,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "tenants"] });
      toast.success(t("Empresa excluída"));
    },
    onError: (err: Error) => {
      toast.error(t("Erro ao excluir a empresa"), { description: err.message });
    },
  });
}
