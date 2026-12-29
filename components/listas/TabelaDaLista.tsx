"use client";

import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  COLUNAS_DA_LISTA,
  COLUNAS_PADRAO,
  type ColunaDaLista,
  type LinhaDaTabela,
} from "@/lib/listas/colunas";
import { SlidersHorizontal } from "@/lib/ui/icons";

/** A escolha de colunas fica guardada neste aparelho. */
const CHAVE = "m1.listas.colunas";
const ouvintes = new Set<() => void>();
const lerGuardado = () => window.localStorage.getItem(CHAVE) ?? "";

function useColunas() {
  const bruto = useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar);
      return () => ouvintes.delete(avisar);
    },
    lerGuardado,
    () => "",
  );
  const [memoria, setMemoria] = useState<string | null>(null);
  const texto = memoria ?? bruto;
  const escolhidas = texto
    ? (texto.split(",").filter((c) => COLUNAS_DA_LISTA.some(([k]) => k === c)) as ColunaDaLista[])
    : COLUNAS_PADRAO;
  const gravar = (novas: ColunaDaLista[]) => {
    const v = novas.join(",") || "nenhuma";
    setMemoria(v);
    try {
      window.localStorage.setItem(CHAVE, v);
    } catch {
      // Navegador sem armazenamento: vale só até fechar.
    }
    ouvintes.forEach((o) => o());
  };
  return [escolhidas, gravar] as const;
}

/** Os clientes da lista em tabela, como no CRM: o nome sempre, o resto você escolhe. */
export function TabelaDaLista({ total, linhas }: { total: number; linhas: LinhaDaTabela[] }) {
  const [colunas, gravar] = useColunas();
  const mostradas = COLUNAS_DA_LISTA.filter(([k]) => colunas.includes(k));
  return (
    <section className="overflow-hidden rounded-xl border border-border">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-2">
        <p className="font-semibold">
          {total} {total === 1 ? "cliente" : "clientes"}
        </p>
        {total > linhas.length && (
          <p className="text-sm text-muted-foreground">mostrando {linhas.length}</p>
        )}
        <Popover modal>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="ml-auto h-11">
              <SlidersHorizontal size={16} aria-hidden className="mr-1.5" />
              Colunas
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="max-h-72 w-64 overflow-y-auto p-2">
            {COLUNAS_DA_LISTA.map(([k, rotulo]) => (
              <label
                key={k}
                className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm hover:bg-secondary"
              >
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={colunas.includes(k)}
                  onChange={(e) =>
                    gravar(e.target.checked ? [...colunas, k] : colunas.filter((c) => c !== k))
                  }
                />
                {rotulo}
              </label>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      {linhas.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">Ninguém cumpre essas regras agora.</p>
      ) : (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card">
              <tr className="border-b border-border text-left text-muted-foreground">
                <th className="px-3 py-2 font-medium">Nome</th>
                {mostradas.map(([k, rotulo]) => (
                  <th key={k} className="px-3 py-2 font-medium whitespace-nowrap">
                    {rotulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {linhas.map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2 font-medium whitespace-nowrap">{l.nome}</td>
                  {mostradas.map(([k]) => (
                    <td key={k} className="max-w-64 truncate px-3 py-2 whitespace-nowrap">
                      {l.valores[k] || "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
