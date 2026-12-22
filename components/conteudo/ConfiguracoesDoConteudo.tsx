"use client";

import Link from "next/link";
import { useState } from "react";

import { corDaLinha } from "@/components/conteudo/LinhaEditorial";
import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CAMPO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  IconeDoCanal,
} from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { useConfigDoConteudo } from "@/hooks/conteudo/usePecas";
import { CANAIS, OPCOES_DE_CANAL } from "@/lib/conteudo/pecas";
import { Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** As redes e as linhas editoriais da empresa. Cada mudança é gravada na hora. */
export function ConfiguracoesDoConteudo() {
  const { config, carregando, erro, tentarDeNovo, salvar } = useConfigDoConteudo();
  const [nova, setNova] = useState("");
  if (carregando) return <CartaoCarregando />;
  if (erro || !config) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const { canais, linhas } = config;
  const doPlaybook = config.linhas_do_playbook.filter((l) => !linhas.includes(l));
  const gravar = (mudou: Partial<{ canais: typeof canais; linhas: string[] }>) =>
    void salvar({ canais, linhas, ...mudou });
  const adicionar = () => {
    const l = nova.trim();
    if (!l) return;
    setNova("");
    if (!linhas.includes(l)) gravar({ linhas: [...linhas, l] });
  };

  return (
    <div className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-4">
      <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <div>
          <h2 className="text-base font-semibold">Redes que a empresa usa</h2>
          <p className="text-sm text-muted-foreground">
            Só as marcadas aparecem ao criar uma peça. Sem nenhuma marcada, aparecem todas.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {OPCOES_DE_CANAL.map((c) => {
            const marcado = canais.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                role="switch"
                aria-checked={marcado}
                onClick={() =>
                  gravar({
                    canais: CANAIS.filter((x) => (x === c.id ? !marcado : canais.includes(x))),
                  })
                }
                className={cn(BOTAO, "justify-start", marcado && "border-primary bg-primary/10")}
              >
                <IconeDoCanal canal={c.id} tamanho={18} />
                {c.rotulo}
                <span
                  aria-hidden
                  className={cn(
                    "ml-auto flex h-6 w-10 items-center rounded-full p-0.5 transition-colors",
                    marcado ? "justify-end bg-primary" : "bg-secondary",
                  )}
                >
                  <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <div>
          <h2 className="text-base font-semibold">Linhas editoriais</h2>
          <p className="text-sm text-muted-foreground">
            Os temas fixos da marca. Tirar uma daqui não muda as peças que já a usam.
          </p>
        </div>
        {linhas.length > 0 ? (
          <ul className="grid gap-2">
            {linhas.map((l) => (
              <li key={l} className="flex items-center gap-2 rounded-xl border py-1 pr-1 pl-3">
                <span className="min-w-0 flex-1">
                  <Etiqueta cor={corDaLinha(l)}>{l}</Etiqueta>
                </span>
                <button
                  type="button"
                  aria-label={`Tirar a linha ${l}`}
                  onClick={() => gravar({ linhas: linhas.filter((x) => x !== l) })}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-error-fg"
                >
                  <Trash size={18} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {linhas.length < 40 ? (
          <form
            className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              adicionar();
            }}
          >
            <input
              value={nova}
              maxLength={120}
              onChange={(e) => setNova(e.target.value)}
              aria-label="Nova linha editorial"
              placeholder="Nova linha editorial"
              className={CAMPO}
            />
            <button type="submit" disabled={!nova.trim()} className={BOTAO_PRINCIPAL}>
              <Plus size={16} weight="bold" aria-hidden />
              Adicionar
            </button>
          </form>
        ) : null}
        {doPlaybook.length > 0 ? (
          <div className="grid gap-2 rounded-xl bg-secondary/50 p-3">
            <p className="text-sm">Estas vêm do Playbook e já aparecem na lista:</p>
            <div className="flex flex-wrap gap-1.5">
              {doPlaybook.map((l) => (
                <Etiqueta key={l} cor={corDaLinha(l)}>
                  {l}
                </Etiqueta>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
        <h2 className="text-base font-semibold">Publicação nas redes</h2>
        <p className="text-sm text-muted-foreground">
          Por enquanto a peça é publicada por você em cada rede, e aqui você marca que ela está no
          ar. As contas da empresa ficam em Conexões.
        </p>
        <Link href="/app/connections" className={cn(BOTAO, "justify-self-start")}>
          Abrir Conexões
        </Link>
      </section>
    </div>
  );
}
