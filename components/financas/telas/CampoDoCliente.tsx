"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { Combobox, Field, brl } from "@/components/financas/kit";
import { Link } from "@/components/financas/rota";
import { useContactList } from "@/hooks/contacts/useContactList";
import { apiClient } from "@/lib/api/client";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { linhasDeParcelas, type VendaDaCarteira } from "@/lib/financas/clientes";
import { dataBR, hoje } from "@/lib/financas/formato";
import type { Contact } from "@/lib/types/contacts";

type Pessoa = Pick<Contact, "id" | "name" | "display_name" | "phone_number">;
const rotulo = (c: Pessoa) => {
  const telefone = phoneForDisplay(c.phone_number ?? "") || undefined;
  const nome = nomeDoContato(c) ?? telefone ?? "Cliente sem nome";
  return { value: c.id, label: nome, sub: nome === telefone ? undefined : telefone };
};

/** De quem é a entrada: busca entre os clientes do CRM. Pode ficar sem ninguém (bônus, devolução). */
export function CampoDoCliente({
  valor,
  aoMudar,
}: {
  valor: string | null;
  aoMudar: (id: string | null) => void;
}) {
  const [termo, setTermo] = useState("");
  const [busca, setBusca] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setBusca(termo.trim()), 250);
    return () => clearTimeout(id);
  }, [termo]);

  const lista = useContactList(busca ? { search: busca, limit: 20 } : { limit: 20 });
  // O escolhido pode não estar na lista da busca: o nome dele é lido à parte.
  const escolhido = useQuery({
    queryKey: ["financas", "cliente-escolhido", valor],
    enabled: valor !== null,
    staleTime: 60_000,
    queryFn: async () => (await apiClient.get<{ data: Pessoa }>(`/api/v1/contacts/${valor}`)).data,
  });

  const opcoes = useMemo(() => {
    const achados = (lista.data?.pages.flatMap((p) => p.data) ?? []).filter(
      (c) => !c.is_anonymized && c.id !== valor,
    );
    return [
      ...(busca ? [] : [{ value: "", label: "Sem cliente" }]),
      ...(valor
        ? [escolhido.data ? rotulo(escolhido.data) : { value: valor, label: "Cliente escolhido" }]
        : []),
      ...achados.map(rotulo),
    ];
  }, [lista.data, busca, valor, escolhido.data]);

  return (
    <Field label="Cliente (opcional)">
      <Combobox
        value={valor ?? ""}
        onChange={(e) => {
          setTermo("");
          aoMudar(e.target.value || null);
        }}
        opcoes={opcoes}
        aoDigitar={setTermo}
        placeholder="Buscar pelo nome ou telefone…"
        vazio={
          lista.isFetching || termo.trim() !== busca ? "Buscando…" : "Nenhum cliente encontrado"
        }
      />
    </Field>
  );
}

/**
 * O cliente escolhido já tem parcela esperando: receber por ela evita contar o mesmo dinheiro duas
 * vezes (uma na parcela prevista, outra no lançamento avulso).
 */
export function ParcelasEmAbertoDoCliente({ cliente }: { cliente: string }) {
  const { data } = useQuery({
    queryKey: ["financas", "clientes"],
    queryFn: async () =>
      (await apiClient.get<{ data: { vendas: VendaDaCarteira[] } }>("/api/v1/financas/clientes"))
        .data.vendas,
  });
  const abertas = linhasDeParcelas(
    (data ?? []).filter((v) => v.contact_id === cliente && !v.avulsa),
    hoje(),
  ).filter((l) => l.situacao === "vencida" || l.situacao === "a_receber");
  const proxima = abertas[0];
  if (!proxima) return null;
  return (
    <p className="rounded-xl bg-warning-bg px-3 py-2 text-sm text-warning-fg" role="status">
      Este cliente já tem {abertas.length === 1 ? "uma parcela" : `${abertas.length} parcelas`} em
      aberto (a próxima é de {brl(proxima.amount_cents)}, em {dataBR(proxima.due_on)}). Se este
      dinheiro é dela, receba por lá para não contar duas vezes.{" "}
      <Link
        className="inline-flex min-h-11 items-center font-semibold underline"
        to={`/financas/clientes?parcela=${proxima.id}`}
      >
        Abrir a parcela
      </Link>
    </p>
  );
}
