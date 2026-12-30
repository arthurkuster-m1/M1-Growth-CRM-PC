"use client";

import { useState } from "react";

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
import { useT } from "@/hooks/i18n/useT";
import { PLANOS, ROTULO_DO_PLANO, type Plano } from "@/lib/plano/planos";
import { CheckCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const DESCRICAO: Record<Plano, string> = {
  essencial: "Início, Agenda, Inbox, Clientes (com as vendas) e Meu site.",
  completo: "Tudo: marketing, Inbox, automações, IA, finanças e Google Agenda.",
};

/**
 * O PLANO da empresa, escolhido só pela agência. Trocar muda o que abre no menu e no servidor; nenhum
 * dado é apagado. Descer para o Essencial pede confirmação, porque a empresa perde telas na hora.
 */
export function EscolhaDoPlano({
  plano,
  onSalvar,
}: {
  /** `null` = o banco ainda não recebeu a atualização dos planos. */
  plano: Plano | null;
  onSalvar: (novo: Plano, anterior: Plano) => void;
}) {
  const t = useT();
  const [confirmando, setConfirmando] = useState(false);

  if (plano === null) {
    return (
      <p className="text-sm text-muted-foreground">
        {t(
          "Falta aplicar no banco a atualização dos planos. Até lá, toda empresa está no Completo.",
        )}
      </p>
    );
  }

  function escolher(novo: Plano) {
    if (!plano || novo === plano) return;
    if (novo === "essencial") setConfirmando(true);
    else onSalvar(novo, plano);
  }

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label={t("Plano")} className="grid gap-3 sm:grid-cols-2">
        {PLANOS.map((p) => {
          const atual = p === plano;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={atual}
              data-testid={`plano-${p}`}
              onClick={() => escolher(p)}
              className={cn(
                "flex min-h-11 items-start gap-3 rounded-2xl border p-4 text-left transition-colors",
                atual ? "border-primary bg-accent-soft" : "hover:border-border-strong",
              )}
            >
              <CheckCircle
                size={20}
                weight={atual ? "fill" : "regular"}
                className={cn("mt-0.5 shrink-0", atual ? "text-primary" : "text-text-subtle")}
                aria-hidden
              />
              <span className="min-w-0">
                <span className="block text-base font-semibold">{t(ROTULO_DO_PLANO[p])}</span>
                <span className="block text-sm text-muted-foreground">{t(DESCRICAO[p])}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        {t(
          "Trocar de plano não apaga nada: o que sai da tela fica guardado e volta com o Completo. Vale em até 20 segundos.",
        )}
      </p>

      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Mudar para o Essencial?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                "A empresa deixa de abrir funis, marketing, automações, IA e finanças, e a sincronização com o Google para. Os dados ficam guardados. Automações, campanhas e agentes de IA que já estiverem ligados continuam rodando: desligue-os antes.",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => onSalvar("essencial", plano)}>
              {t("Mudar para o Essencial")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
