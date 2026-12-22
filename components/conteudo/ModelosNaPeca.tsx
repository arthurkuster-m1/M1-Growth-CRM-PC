"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { CartaoDoModelo } from "@/components/conteudo/CartaoDoModelo";
import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CAMPO,
  CartaoCarregando,
  CartaoDeErro,
} from "@/components/conteudo/Pecas";
import { BOTAO_PEQUENO } from "@/components/marketing/ImportarDeTexto";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAcoesDosModelos, useModelosDeRoteiro } from "@/hooks/conteudo/useModelosDeRoteiro";
import {
  ehAnotacaoInterna,
  emBranco,
  semAnotacoes,
  type Documento,
} from "@/lib/anotacoes/documento";
import {
  MODELOS_PRONTOS,
  soAsEtapas,
  type ModeloDeRoteiro,
} from "@/lib/conteudo/modelos-de-roteiro";
import { Plus, Stack } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const JANELA = "max-h-[90dvh] max-w-3xl gap-4 overflow-y-auto p-5 sm:rounded-2xl";

/** Na fila de botões do roteiro: começar por um modelo, ou guardar o que está escrito como um modelo novo. */
export function ModelosNaPeca({
  blocos,
  aoUsar,
}: {
  blocos: Documento;
  aoUsar: (modelo: ModeloDeRoteiro, onde: "tudo" | "fim") => void;
}) {
  const [aberta, setAberta] = useState<"usar" | "salvar" | null>(null);
  const fechar = () => setAberta(null);
  return (
    <>
      <button
        type="button"
        onClick={() => setAberta("usar")}
        className={cn(BOTAO_PEQUENO, "gap-1.5")}
      >
        <Stack size={16} aria-hidden />
        Usar um modelo de roteiro
      </button>
      {emBranco(blocos) ? null : (
        <button
          type="button"
          onClick={() => setAberta("salvar")}
          className={cn(BOTAO_PEQUENO, "gap-1.5")}
        >
          <Plus size={16} aria-hidden />
          Salvar como modelo
        </button>
      )}
      <Dialog open={aberta === "usar"} onOpenChange={(a) => !a && fechar()}>
        <DialogContent className={JANELA}>
          <Escolher
            temFala={!emBranco(semAnotacoes(blocos))}
            aoUsar={(modelo, onde) => {
              aoUsar(modelo, onde);
              fechar();
              toast.success("Modelo no roteiro. Ctrl+Z desfaz.");
            }}
          />
        </DialogContent>
      </Dialog>
      <Dialog open={aberta === "salvar"} onOpenChange={(a) => !a && fechar()}>
        <DialogContent className={cn(JANELA, "max-w-lg")}>
          <Salvar blocos={blocos} aoFechar={fechar} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function Escolher({
  temFala,
  aoUsar,
}: {
  temFala: boolean;
  aoUsar: (modelo: ModeloDeRoteiro, onde: "tudo" | "fim") => void;
}) {
  const { modelos, carregando, erro, tentarDeNovo } = useModelosDeRoteiro();
  const lista = (itens: readonly ModeloDeRoteiro[]) => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {itens.map((m) => (
        <CartaoDoModelo key={m.id} modelo={m}>
          <button type="button" onClick={() => aoUsar(m, "tudo")} className={BOTAO_PRINCIPAL}>
            {temFala ? "Trocar o texto" : "Usar este"}
          </button>
          {temFala ? (
            <button type="button" onClick={() => aoUsar(m, "fim")} className={BOTAO}>
              Pôr no fim
            </button>
          ) : null}
        </CartaoDoModelo>
      ))}
    </div>
  );
  return (
    <>
      <div className="grid gap-1 pr-8">
        <DialogTitle className="text-lg font-semibold">Modelos de roteiro</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          Cada etapa entra como uma Anotação, com uma linha embaixo para você escrever. O cliente
          não vê as anotações.
        </DialogDescription>
      </div>
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Meus modelos</h2>
          <Link href="/app/conteudo/playbook?aba=modelos" className={BOTAO}>
            Montar ou editar modelos
          </Link>
        </div>
        {carregando ? (
          <CartaoCarregando />
        ) : erro ? (
          <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />
        ) : modelos.length > 0 ? (
          lista(modelos)
        ) : (
          <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            Você ainda não tem modelos seus. Escreva um roteiro e use “Salvar como modelo”, ou monte
            um do zero no Playbook.
          </p>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="text-base font-semibold">Modelos prontos</h2>
        {lista(MODELOS_PRONTOS)}
      </section>
    </>
  );
}

function Salvar({ blocos, aoFechar }: { blocos: Documento; aoFechar: () => void }) {
  const { criar } = useAcoesDosModelos();
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const temEtapas = blocos.some((n) => ehAnotacaoInterna(n) || n.type === "heading");
  const [semFalas, setSemFalas] = useState(temEtapas);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    setSalvando(true);
    const deu = await criar({ nome, descricao, blocos: semFalas ? soAsEtapas(blocos) : blocos });
    setSalvando(false);
    if (!deu) return;
    toast.success("Modelo salvo.");
    aoFechar();
  }
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void salvar();
      }}
    >
      <div className="grid gap-1 pr-8">
        <DialogTitle className="text-lg font-semibold">Salvar como modelo</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          O modelo fica disponível em todas as peças. Esta peça não muda.
        </DialogDescription>
      </div>
      <label className="grid gap-1.5 text-sm font-medium">
        Nome
        <input
          value={nome}
          maxLength={120}
          autoFocus
          onChange={(e) => setNome(e.target.value)}
          className={CAMPO}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Para que serve (opcional)
        <textarea
          value={descricao}
          maxLength={500}
          rows={2}
          onChange={(e) => setDescricao(e.target.value)}
          className={cn(CAMPO, "py-2.5 font-normal")}
        />
      </label>
      {temEtapas ? (
        <label className="flex min-h-11 items-center gap-3 rounded-xl border p-3 text-sm">
          <input
            type="checkbox"
            checked={semFalas}
            onChange={(e) => setSemFalas(e.target.checked)}
            className="size-5 shrink-0 accent-primary"
          />
          Guardar só as etapas (anotações e títulos), sem as falas
        </label>
      ) : null}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button type="button" onClick={aoFechar} className={BOTAO}>
          Cancelar
        </button>
        <button type="submit" disabled={!nome.trim() || salvando} className={BOTAO_PRINCIPAL}>
          Salvar modelo
        </button>
      </div>
    </form>
  );
}
