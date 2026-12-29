"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  DIAS_PARA_SUMIDO_PADRAO,
  recursosDoTipo,
  TIPOS_DE_CRM,
  type ModeloDeCrm,
  type TipoDeCrm as Tipo,
} from "@/lib/crm/modelo";
import { cn } from "@/lib/utils";

const TEXTO_DO_TIPO: Record<Tipo, { nome: string; para: string; descricao: string }> = {
  simples: {
    nome: "Simples",
    para: "Barbearia, salão, clínica estética, comércio",
    descricao:
      "Só a lista de clientes. Cada venda entra direto no cliente, com última visita e histórico de pagamentos.",
  },
  completo: {
    nome: "Completo",
    para: "Agência, serviços, venda consultiva",
    descricao:
      "Clientes, oportunidades por funil e vendas. Um cliente pode ter vários projetos, cada um na sua fase.",
  },
};

/** Os dois tipos de CRM em cartões (ficha da empresa e "Nova empresa"). */
export function EscolherTipoDeCrm({
  valor,
  aoEscolher,
  desabilitado,
}: {
  valor: Tipo;
  aoEscolher: (tipo: Tipo) => void;
  desabilitado?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="Tipo de CRM" className="grid gap-2 sm:grid-cols-2">
      {[...TIPOS_DE_CRM].reverse().map((tipo) => {
        const texto = TEXTO_DO_TIPO[tipo];
        return (
          <button
            key={tipo}
            type="button"
            role="radio"
            aria-checked={valor === tipo}
            disabled={desabilitado}
            onClick={() => aoEscolher(tipo)}
            className={cn(
              "min-w-0 rounded-2xl border bg-card p-4 text-left transition-colors hover:bg-secondary/50 disabled:opacity-60",
              valor === tipo && "border-primary ring-1 ring-primary",
            )}
          >
            <span className="block text-base font-semibold">{texto.nome}</span>
            <span className="block text-sm font-medium text-muted-foreground">{texto.para}</span>
            <span className="mt-1.5 block text-sm">{texto.descricao}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * O TIPO DE CRM da empresa e o que fica ligado nele. Rascunho com um Salvar só, como as Áreas de
 * trabalho. Trocar de tipo não mexe em dado nenhum: muda o que a empresa vê.
 */
export function TipoDeCrm({
  valor,
  onSalvar,
}: {
  valor: ModeloDeCrm;
  onSalvar: (novo: ModeloDeCrm, anterior: ModeloDeCrm) => void;
}) {
  const [rascunho, setRascunho] = useState(valor);
  const [dias, setDias] = useState(String(valor.dias_para_sumido));
  const diasLidos = Number(dias);
  const diasValidos = Number.isInteger(diasLidos) && diasLidos >= 7 && diasLidos <= 730;
  const pronto = { ...rascunho, dias_para_sumido: diasValidos ? diasLidos : -1 };
  const mudou = JSON.stringify(pronto) !== JSON.stringify(valor);
  const usaDias = rascunho.tipo === "simples" && rascunho.recursos.sumidos;

  return (
    <div className="grid gap-4">
      <EscolherTipoDeCrm
        valor={rascunho.tipo}
        aoEscolher={(tipo) => setRascunho((r) => ({ ...r, tipo }))}
      />
      <div className="grid gap-1">
        <p className="text-sm font-semibold">O que esta empresa vê no CRM</p>
        <ul className="divide-y">
          {rascunho.tipo === "completo" ? (
            <li className="py-2">
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
                <span className="min-w-0">
                  <span className="block text-sm font-medium">Lista única de clientes (novo)</span>
                  <span className="block text-sm text-muted-foreground">
                    Uma linha por cliente, já com a etapa, o valor e a próxima ação do negócio
                    atual, e uma ficha só com tudo. As Oportunidades de hoje continuam na aba
                    “Avançado”.
                  </span>
                </span>
                <Switch
                  aria-label="Lista única de clientes (novo)"
                  checked={rascunho.lista_unica}
                  onCheckedChange={(ligado) => setRascunho((x) => ({ ...x, lista_unica: ligado }))}
                />
              </label>
            </li>
          ) : null}
          {recursosDoTipo(rascunho.tipo).map((r) => (
            <li key={r.id} className="py-2">
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{r.nome}</span>
                  <span className="block text-sm text-muted-foreground">{r.descricao}</span>
                </span>
                <Switch
                  aria-label={r.nome}
                  checked={rascunho.recursos[r.id]}
                  onCheckedChange={(ligado) =>
                    setRascunho((x) => ({
                      ...x,
                      recursos: { ...x.recursos, [r.id]: ligado },
                    }))
                  }
                />
              </label>
              {r.id === "sumidos" && usaDias ? (
                <label className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  Conta como sumido depois de
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={7}
                    max={730}
                    aria-invalid={!diasValidos}
                    className="w-24"
                    placeholder={String(DIAS_PARA_SUMIDO_PADRAO)}
                    value={dias}
                    onChange={(e) => setDias(e.target.value)}
                  />
                  dias sem vir
                  {!diasValidos ? (
                    <span className="basis-full text-error-fg">Use de 7 a 730 dias.</span>
                  ) : null}
                </label>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
      <p className="text-sm text-muted-foreground">
        Trocar de tipo não apaga nada: clientes, vendas e pagamentos são os mesmos nos dois. O menu
        lateral da empresa se escolhe em “Áreas de trabalho”, logo abaixo.
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={!mudou || !diasValidos}
          onClick={() => onSalvar(pronto, valor)}
        >
          Salvar tipo de CRM
        </Button>
        {mudou ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setRascunho(valor);
              setDias(String(valor.dias_para_sumido));
            }}
          >
            Desfazer
          </Button>
        ) : null}
      </div>
    </div>
  );
}
