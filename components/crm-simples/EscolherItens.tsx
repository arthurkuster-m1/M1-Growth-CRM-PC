"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import { CLASSE_DO_INPUT, Input } from "@/components/ui/input";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import {
  useCatalogoDeProdutos,
  type ProdutoDoCatalogo,
} from "@/hooks/vendas/useCatalogoDeProdutos";
import { apiClient } from "@/lib/api/client";
import { roleAtLeast } from "@/lib/auth/types";
import type { ItemDoFormulario } from "@/lib/crm/venda-simples";
import { moedaDoNumero, semAcento } from "@/lib/marketing/produtos-csv";
import { Plus, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const paraItem = (p: ProdutoDoCatalogo): ItemDoFormulario => ({
  product_id: p.id,
  nome: p.nome,
  centavos: p.valor > 0 ? Math.round(p.valor * 100) : null,
});

/**
 * O que foi feito ou comprado: os itens da venda com o valor de cada um (nasce do preço de tabela e
 * pode mudar) e, para quem administra, o cadastro rápido de um serviço novo ali mesmo. O serviço
 * criado entra no mesmo catálogo de Produtos e Ofertas, já publicado.
 */
export function EscolherItens({
  itens,
  aoMudar,
}: {
  itens: ItemDoFormulario[];
  aoMudar: (itens: ItemDoFormulario[]) => void;
}) {
  const qc = useQueryClient();
  const org = useActiveOrg();
  const { produtos, carregando } = useCatalogoDeProdutos();
  const podeCriar = roleAtLeast(org?.role, "manager");
  const [novo, setNovo] = useState<{ nome: string; centavos: number | null } | null>(null);
  const [criando, setCriando] = useState(false);

  async function criar() {
    if (!novo || novo.nome.trim().length < 2) return;
    const nome = novo.nome.trim();
    const mesmoNome = (p: ProdutoDoCatalogo) => semAcento(p.nome) === semAcento(nome);
    setCriando(true);
    try {
      await apiClient.post("/api/v1/marketing/ofertas/importar", {
        publicar: true,
        linhas: [{ nome, preco: novo.centavos ? moedaDoNumero(novo.centavos / 100) : "" }],
      });
      await qc.invalidateQueries({ queryKey: ["catalogo-de-produtos"] });
      const lista = qc.getQueryData<ProdutoDoCatalogo[]>(["catalogo-de-produtos"]) ?? [];
      const criado = lista.find(mesmoNome);
      if (!criado) {
        toast.error("O serviço foi criado, mas a lista não atualizou. Escolha-o na lista.");
        return;
      }
      aoMudar([
        ...itens,
        { ...paraItem(criado), centavos: novo.centavos ?? paraItem(criado).centavos },
      ]);
      setNovo(null);
    } catch (e) {
      showApiError(e);
    } finally {
      setCriando(false);
    }
  }

  const semCatalogo = !carregando && produtos.length === 0;
  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">Serviço ou produto</p>
      {itens.map((item, i) => (
        <div key={`${item.product_id}-${i}`} className="flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 text-sm font-medium break-words">{item.nome}</span>
          <CampoDeCentavos
            centavos={item.centavos}
            aria-label={`Valor de ${item.nome}`}
            className={cn(CLASSE_DO_INPUT, "w-32 shrink-0 px-3 text-right tabular-nums")}
            aoMudar={(centavos) => aoMudar(itens.map((x, k) => (k === i ? { ...x, centavos } : x)))}
          />
          <button
            type="button"
            aria-label={`Tirar ${item.nome}`}
            onClick={() => aoMudar(itens.filter((_, k) => k !== i))}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary"
          >
            <X size={16} aria-hidden />
          </button>
        </div>
      ))}

      {produtos.length > 0 ? (
        <SeletorEmPopup
          rotulo="Adicionar serviço ou produto"
          placeholder={itens.length === 0 ? "Escolher…" : "Adicionar outro…"}
          valor=""
          className="min-h-11 text-base md:text-sm"
          opcoes={produtos.map((p) => ({
            id: p.id,
            rotulo: p.valor > 0 ? `${p.nome} · ${moedaDoNumero(p.valor)}` : p.nome,
          }))}
          aoEscolher={(id) => {
            const p = produtos.find((x) => x.id === id);
            if (p) aoMudar([...itens, paraItem(p)]);
          }}
        />
      ) : null}
      {semCatalogo && !podeCriar ? (
        <p className="text-sm text-muted-foreground">
          Nenhum serviço cadastrado ainda. Peça para quem administra a empresa cadastrar o primeiro.
        </p>
      ) : null}

      {podeCriar && (novo || semCatalogo) ? (
        <div className="grid gap-2 rounded-xl border border-dashed p-3">
          <p className="text-sm font-medium">
            {semCatalogo ? "Cadastre o primeiro serviço ou produto" : "Novo serviço ou produto"}
          </p>
          <Input
            aria-label="Nome do serviço ou produto"
            placeholder="Ex.: Corte de cabelo"
            maxLength={200}
            value={novo?.nome ?? ""}
            onChange={(e) => setNovo({ nome: e.target.value, centavos: novo?.centavos ?? null })}
          />
          <CampoDeCentavos
            centavos={novo?.centavos ?? null}
            aria-label="Preço"
            className={CLASSE_DO_INPUT}
            aoMudar={(centavos) => setNovo({ nome: novo?.nome ?? "", centavos })}
          />
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={criando || (novo?.nome.trim().length ?? 0) < 2}
              onClick={() => void criar()}
            >
              {criando ? "Salvando…" : "Cadastrar e usar"}
            </Button>
            {novo && !semCatalogo ? (
              <Button type="button" variant="ghost" onClick={() => setNovo(null)}>
                Cancelar
              </Button>
            ) : null}
          </div>
        </div>
      ) : podeCriar && !carregando ? (
        <button
          type="button"
          onClick={() => setNovo({ nome: "", centavos: null })}
          className="inline-flex min-h-11 w-fit items-center gap-1.5 rounded-xl px-2 text-sm font-medium text-primary hover:bg-secondary"
        >
          <Plus size={14} weight="bold" aria-hidden />
          Cadastrar um serviço novo
        </button>
      ) : null}
    </div>
  );
}
