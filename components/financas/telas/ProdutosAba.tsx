"use client";

import { useCallback, useEffect, useState } from "react";
import { Package } from "@/lib/ui/icons";
import { Card, EmptyState, Field, Select, useToast } from "@/components/financas/kit";
import {
  ligarProdutoACategoria,
  listarProdutosComCategoria,
  useFinancas,
  type ProdutoComCategoria,
} from "@/lib/financas/dados";

/**
 * Configurações › Produtos: em qual categoria de receita entra o dinheiro de cada produto. Vale para
 * as vendas novas e para as que já existem (menos as que tiveram a categoria mudada à mão).
 */
export function ProdutosAba() {
  const { categorias } = useFinancas();
  const toast = useToast();
  const [lista, setLista] = useState<ProdutoComCategoria[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => {
    listarProdutosComCategoria().then(
      (l) => {
        setLista(l);
        setErro(null);
      },
      (e: Error) => setErro(e.message),
    );
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);
  const receitas = categorias.filter((c) => c.tipo === "entrada" && c.ativa);
  const ligar = async (p: ProdutoComCategoria, category_id: string | null) => {
    try {
      await ligarProdutoACategoria(p.product_id, category_id);
      toast("Categoria salva");
      carregar();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <Card>
      <div className="grid gap-4">
        <p className="t-body-sm t-muted">
          Escolha em qual categoria de receita entra o dinheiro de cada produto. Sem escolha, a
          venda entra em “Vendas”. Para criar uma categoria nova, use a aba Categorias.
        </p>
        {erro ? (
          <p className="fi-error-text" role="alert">
            {erro}
          </p>
        ) : lista === null ? (
          <p className="t-body t-muted">Carregando…</p>
        ) : lista.length === 0 ? (
          <EmptyState icon={<Package size={30} />} title="Nenhum produto ainda">
            Cadastre em Marketing, em Produtos e ofertas. Eles aparecem aqui sozinhos.
          </EmptyState>
        ) : (
          lista.map((p) => (
            <Field key={p.product_id} label={p.nome}>
              <Select
                value={p.category_id ?? ""}
                onChange={(e) => void ligar(p, e.target.value || null)}
                data-testid={`produto-categoria-${p.product_id}`}
              >
                <option value="">Vendas (padrão)</option>
                {receitas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </Select>
            </Field>
          ))
        )}
      </div>
    </Card>
  );
}
