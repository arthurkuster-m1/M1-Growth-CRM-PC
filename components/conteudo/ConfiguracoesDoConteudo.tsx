"use client";

import Link from "next/link";

import {
  BOTAO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  IconeDoCanal,
} from "@/components/conteudo/Pecas";
import { useConfigDoConteudo } from "@/hooks/conteudo/usePecas";
import { CANAIS, OPCOES_DE_CANAL } from "@/lib/conteudo/pecas";
import { cn } from "@/lib/utils";

/** As redes da empresa. Cada mudança é gravada na hora. */
export function ConfiguracoesDoConteudo() {
  const { config, carregando, erro, tentarDeNovo, salvar } = useConfigDoConteudo();
  if (carregando) return <CartaoCarregando />;
  if (erro || !config) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const { canais } = config;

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
                  void salvar({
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

      <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
        <h2 className="text-base font-semibold">Linhas editoriais</h2>
        <p className="text-sm text-muted-foreground">
          Os temas fixos da marca agora são cadastrados no Playbook, junto com os ganchos.
        </p>
        <Link href="/app/conteudo/playbook" className={cn(BOTAO, "justify-self-start")}>
          Abrir o Playbook
        </Link>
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
