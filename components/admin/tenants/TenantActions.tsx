"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SuspendDialog } from "./SuspendDialog";
import { DeleteTenantDialog } from "./DeleteTenantDialog";
import { ReactivateDialog } from "./ReactivateDialog";
import { useT } from "@/hooks/i18n/useT";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface TenantActionsProps {
  organizationId: string;
  organizationName: string;
  status: "active" | "suspended" | "redacted";
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function TenantActions({ organizationId, organizationName, status }: TenantActionsProps) {
  const t = useT();
  const [suspendOpen, setSuspendOpen] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canSuspend = status === "active";
  const isSuspended = status === "suspended";
  const isRedacted = status === "redacted";

  return (
    <>
      <div id="empresa-acoes" className="scroll-mt-24 space-y-4 rounded-lg border bg-card p-5">
        <h2 className="text-sm font-semibold tracking-wider text-text-muted uppercase">
          {t("Ações")}
        </h2>

        {/* Suspend */}
        {canSuspend && (
          <Button
            className="w-full"
            variant="destructive"
            onClick={() => setSuspendOpen(true)}
            aria-label={t("Suspender empresa")}
          >
            {t("Suspender empresa")}
          </Button>
        )}

        {/* Reactivate */}
        {isSuspended && (
          <Button
            className="w-full"
            variant="outline"
            onClick={() => setReactivateOpen(true)}
            aria-label={t("Reativar empresa")}
          >
            {t("Reativar empresa")}
          </Button>
        )}

        {/* Excluir de vez — fica embaixo de Suspender, vale para qualquer situação */}
        <Button
          className="w-full"
          variant="outline"
          onClick={() => setDeleteOpen(true)}
          aria-label={t("Excluir empresa")}
        >
          {t("Excluir empresa")}
        </Button>

        {isRedacted && (
          <p className="py-2 text-center text-xs text-text-muted">
            {t("Empresa anonimizada — ações de gestão não disponíveis.")}
          </p>
        )}
      </div>

      <SuspendDialog
        open={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        organizationId={organizationId}
      />

      <DeleteTenantDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        organizationId={organizationId}
        organizationName={organizationName}
      />

      <ReactivateDialog
        open={reactivateOpen}
        onClose={() => setReactivateOpen(false)}
        organizationId={organizationId}
      />
    </>
  );
}
