"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { LixeiraDoCRM } from "@/components/clientes/LixeiraDoCRM";
import { ListaDeClientes } from "@/components/crm-simples/ListaDeClientes";
import { VendasSimples } from "@/components/crm-simples/VendasSimples";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { roleAtLeast } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

type Aba = "clientes" | "vendas" | "lixeira";

/**
 * O CRM SIMPLES (barbearia, salão, clínica estética): abre na lista de clientes, e cada venda é
 * registrada direto no cliente. Nada de oportunidade nem funil. Quem escolhe este modelo é a
 * agência, na ficha da empresa (`lib/crm/modelo.ts`).
 */
export function CrmSimples() {
  const caminho = usePathname();
  const org = useActiveOrg();
  const { recursos } = useModeloDeCrm();
  const daEquipe = roleAtLeast(org?.role, "agent");
  const abas: Array<{ id: Aba; rotulo: string }> = [
    { id: "clientes", rotulo: "Clientes" },
    ...(daEquipe && recursos.vendas ? [{ id: "vendas" as const, rotulo: "Vendas" }] : []),
    ...(daEquipe ? [{ id: "lixeira" as const, rotulo: "Lixeira" }] : []),
  ];
  const pedida = useSearchParams().get("visao");
  const aba = abas.find((a) => a.id === pedida)?.id ?? "clientes";

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <nav
        role="tablist"
        aria-label="Clientes"
        className="flex min-w-0 gap-1 rounded-2xl border bg-card p-1"
      >
        {abas.map((a) => (
          <Link
            key={a.id}
            role="tab"
            aria-selected={aba === a.id}
            href={a.id === "clientes" ? caminho : `${caminho}?visao=${a.id}`}
            replace
            scroll={false}
            className={cn(
              "flex min-h-11 flex-1 items-center justify-center rounded-xl px-3 text-sm font-medium transition-colors",
              aba === a.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>
      {aba === "clientes" ? <ListaDeClientes /> : null}
      {aba === "vendas" ? <VendasSimples /> : null}
      {aba === "lixeira" ? <LixeiraDoCRM /> : null}
    </div>
  );
}
