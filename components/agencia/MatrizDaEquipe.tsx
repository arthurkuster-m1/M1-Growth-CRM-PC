"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { definirAcessoDoCliente } from "@/app/actions/agencia/delegacao";
import { useT } from "@/hooks/i18n/useT";
import { PAPEIS_DELEGAVEIS, ROTULO_DO_PAPEL_DELEGADO, type Acesso } from "@/lib/agencia/delegacao";
import { SelectDoApp } from "@/components/ui/SelectDoApp";

export interface PessoaDaEquipe {
  id: string;
  nome: string;
  /** O papel ativo em cada cliente (`clienteId` → papel); ausente = sem acesso. */
  acessos: Record<string, string>;
}

const ERROS: Record<string, string> = {
  last_admin: "Não é possível tirar o último admin deste cliente.",
  forbidden: "Só o super-admin pode delegar.",
  mfa_required: "Confirme a verificação em duas etapas e tente de novo.",
  not_team_member: "Essa pessoa não é da equipe.",
};

function Celula({
  pessoa,
  cliente,
}: {
  pessoa: PessoaDaEquipe;
  cliente: { id: string; name: string };
}) {
  const t = useT();
  const router = useRouter();
  const inicial = pessoa.acessos[cliente.id] ?? "";
  const [valor, setValor] = useState(inicial);
  const [pendente, iniciar] = useTransition();
  return (
    <SelectDoApp
      value={valor}
      disabled={pendente}
      aria-label={`${pessoa.nome} — ${cliente.name}`}
      onChange={(e) => {
        const novo = e.target.value;
        const anterior = valor;
        setValor(novo);
        iniciar(async () => {
          const r = await definirAcessoDoCliente(pessoa.id, cliente.id, novo === "" ? null : novo);
          if (!r.ok) {
            setValor(anterior);
            toast.error(t(ERROS[r.error] ?? "Não foi possível salvar."));
            return;
          }
          router.refresh();
        });
      }}
      className="h-8 w-full min-w-24 rounded-lg border bg-card px-2 text-xs max-md:h-11 max-md:w-40 max-md:shrink-0 max-md:text-sm"
    >
      <option value="">{t("Sem acesso")}</option>
      {PAPEIS_DELEGAVEIS.map((p) => (
        <option key={p} value={p}>
          {t(ROTULO_DO_PAPEL_DELEGADO[p])}
        </option>
      ))}
      {valor && !(PAPEIS_DELEGAVEIS as readonly string[]).includes(valor) ? (
        <option value={valor} disabled>
          {valor}
        </option>
      ) : null}
    </SelectDoApp>
  );
}

export type { Acesso };

export function MatrizDaEquipe({
  equipe,
  clientes,
}: {
  equipe: PessoaDaEquipe[];
  clientes: { id: string; name: string }[];
}) {
  const t = useT();
  if (equipe.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed bg-card px-3 py-6 text-center text-sm text-muted-foreground">
        {t("Nenhuma outra pessoa na equipe ainda. Convide alguém no botão acima.")}
      </p>
    );
  }
  return (
    // No celular cada pessoa vira um cartão com os clientes embaixo: na tabela, a coluna do nome (presa)
    // tomava a tela e os acessos ficavam escondidos à direita.
    <div className="overflow-x-auto rounded-2xl border bg-card max-md:overflow-visible max-md:border-0 max-md:bg-transparent">
      <table className="w-full text-sm max-md:block">
        <thead className="bg-secondary/50 text-left text-xs text-muted-foreground max-md:hidden">
          <tr>
            <th className="sticky left-0 bg-secondary/50 px-3 py-2 font-medium">{t("Pessoa")}</th>
            {clientes.map((c) => (
              <th key={c.id} className="px-3 py-2 font-medium whitespace-nowrap">
                {c.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:grid max-md:gap-3">
          {equipe.map((p) => (
            <tr
              key={p.id}
              className="border-t max-md:block max-md:rounded-2xl max-md:border max-md:bg-card max-md:p-4 max-md:shadow-sm"
            >
              <td className="sticky left-0 bg-card px-3 py-2 font-medium whitespace-nowrap max-md:static max-md:block max-md:p-0 max-md:pb-2 max-md:text-base max-md:font-semibold max-md:whitespace-normal">
                {p.nome}
              </td>
              {clientes.map((c) => (
                <td
                  key={c.id}
                  className="px-3 py-2 max-md:flex max-md:items-center max-md:justify-between max-md:gap-3 max-md:px-0"
                >
                  <span className="min-w-0 truncate text-muted-foreground md:hidden">{c.name}</span>
                  <Celula pessoa={p} cliente={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
