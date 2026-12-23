"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { useConverterRegra } from "@/hooks/automacoes/useAutomacoes";

/** Link direto para uma automação do formato antigo: converte quando a pessoa confirma. */
export function AbrirRegraAntiga({ id, nome }: { id: string; nome: string }) {
  const router = useRouter();
  const converter = useConverterRegra();
  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <h1 className="text-lg font-bold">{nome}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Esta automação foi montada no formato antigo. Abrir no diagrama não muda o que ela faz.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-11"
            disabled={converter.isPending}
            onClick={() =>
              converter.mutate(id, {
                onSuccess: (novo) => router.replace(`/app/automacoes/${novo}`),
              })
            }
          >
            {converter.isPending ? "Abrindo…" : "Abrir no diagrama"}
          </Button>
          <Button asChild variant="outline" className="h-11">
            <Link href="/app/automacoes">Voltar</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
