import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { EmbutidoDoCliente } from "@/components/agencia/EmbutidoDoCliente";
import { SeletorDeClientes } from "@/components/agencia/SeletorDeClientes";
import { TagDoCliente } from "@/components/agencia/TagDoCliente";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { clientesDaAgencia, clientesSelecionados } from "@/lib/agencia/acesso";
import { requireAuth } from "@/lib/auth/server";
import { PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Conteúdo" };

const TELAS = [
  { id: "calendario", rotulo: "Calendário" },
  { id: "conteudos", rotulo: "Conteúdos" },
  { id: "aprovacao", rotulo: "Aprovação" },
  { id: "ideias", rotulo: "Banco de ideias" },
  { id: "playbook", rotulo: "Playbook" },
  { id: "resultados", rotulo: "Resultados" },
] as const;

/** MODO AGÊNCIA · Conteúdo: a tela escolhida da Produção de conteúdo, uma por cliente. */
export default async function ConteudoDaAgenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ tela?: string | string[] }>;
}) {
  const user = await requireAuth();
  const todos = await clientesDaAgencia(user);
  if (todos.length === 0) redirect("/403");
  const escolhidos = await clientesSelecionados(todos);
  const { tela: pedida } = await searchParams;
  const tela = TELAS.find((x) => x.id === pedida) ?? TELAS[0];

  return (
    <PaginaDeMarketing
      tom="pink"
      larga
      icone={<PencilSimple weight="duotone" aria-hidden />}
      superior="Modo agência"
      titulo="Conteúdo"
      descricao="A produção de conteúdo de todos os clientes, da ideia ao resultado."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3 shadow-sm">
        <nav aria-label="Telas" className="flex min-w-0 flex-wrap gap-1">
          {TELAS.map((x) => (
            <Link
              key={x.id}
              href={`/app/agencia/conteudo?tela=${x.id}`}
              aria-current={x.id === tela.id ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium",
                x.id === tela.id ? "bg-primary text-primary-foreground" : "hover:bg-secondary",
              )}
            >
              {x.rotulo}
            </Link>
          ))}
        </nav>
        <SeletorDeClientes
          clientes={todos.map((c) => ({ id: c.id, name: c.name, cor: c.cor }))}
          selecionados={escolhidos.length === todos.length ? [] : escolhidos.map((c) => c.id)}
        />
      </div>
      {escolhidos.map((c) => (
        <section key={c.id} aria-label={c.name} className="grid gap-2">
          <h2>
            <TagDoCliente nome={c.name} cor={c.cor} grande />
          </h2>
          <EmbutidoDoCliente
            key={tela.id}
            caminho={`/app/conteudo/${tela.id}`}
            clienteId={c.id}
            titulo={`${tela.rotulo} · ${c.name}`}
          />
        </section>
      ))}
    </PaginaDeMarketing>
  );
}
