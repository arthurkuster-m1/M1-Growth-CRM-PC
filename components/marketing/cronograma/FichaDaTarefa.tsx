"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { useClienteDaAgencia } from "@/components/agencia/ClienteDaAgenciaProvider";
import { ExplicacaoDaTarefa } from "@/components/guia/ExplicacaoDaTarefa";
import { periodoEmPalavras } from "@/components/marketing/cronograma/periodo";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useActiveOrg, useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import { useT } from "@/hooks/i18n/useT";
import { roleAtLeast } from "@/lib/auth/types";
import type { ConfigDoCronograma, ItemDoCronograma } from "@/lib/marketing/cronograma";
import { acaoDoGuia, notasDaPessoa } from "@/lib/marketing/cronograma-do-guia";

// A tela de Tarefas só é baixada quando alguém abre uma ficha.
const TarefaPorInteiro = dynamic(
  () =>
    import("@/app/app/tarefas/_components/TarefasMotorClient").then((m) => m.TarefasMotorClient),
  { ssr: false },
);

/**
 * A FICHA de uma tarefa do cronograma: a MESMA que abre em Tarefas (propriedades, descrição, comentários),
 * com o que o Guia explica dela em cima. A ação que ainda não está em Tarefas mostra a explicação e o
 * botão que a cria lá.
 */
export function FichaDaTarefa({
  taskId,
  item,
  config,
  podeEditar,
  aoCriarTarefa,
  aoFechar,
}: {
  taskId: string | null;
  /** A linha do cronograma (nula quando a ficha abriu pela lista da semana). */
  item: ItemDoCronograma | null;
  config: ConfigDoCronograma;
  /** A agência: cria a tarefa e vê a explicação do Guia. */
  podeEditar: boolean;
  aoCriarTarefa: (itemId: string) => Promise<string | null>;
  aoFechar: () => void;
}) {
  const t = useT();
  const cliente = useClienteDaAgencia();
  const org = useActiveOrg();
  const usuario = useUsuarioSeguro();
  const [agoraIso] = useState(() => new Date().toISOString());
  const [criada, setCriada] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const id = taskId ?? criada;
  const notas = item ? notasDaPessoa(item.notas) : "";
  const blocoDasNotas = notas ? (
    <p className="rounded-2xl border bg-secondary/50 p-4 text-base leading-relaxed whitespace-pre-line">
      {notas}
    </p>
  ) : null;

  if (id)
    return (
      <TarefaPorInteiro
        key={id}
        soPainel
        popup
        abrirInicial={id}
        topo={
          podeEditar || blocoDasNotas ? (
            <>
              {podeEditar ? <ExplicacaoDaTarefa tarefa={id} /> : null}
              {blocoDasNotas}
            </>
          ) : undefined
        }
        aoFecharPainel={aoFechar}
        nomeDaOrganizacao={cliente?.name ?? org?.name ?? ""}
        fuso={usuario?.timezone || "America/Sao_Paulo"}
        usuarioId={usuario?.id ?? ""}
        podeEditar={podeEditar || (!cliente && !!org?.role && roleAtLeast(org.role, "agent"))}
        podeConfigurar={podeEditar}
        agoraIso={agoraIso}
      />
    );

  if (!item) return null;
  const acao = acaoDoGuia(item);
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="pr-8 text-left text-xl leading-snug">{item.acao}</DialogTitle>
          <DialogDescription className="text-left text-base">
            {[item.fase.trim(), periodoEmPalavras(item, config)].filter(Boolean).join(" · ")}
          </DialogDescription>
        </DialogHeader>
        {podeEditar && acao ? <ExplicacaoDaTarefa acao={acao} /> : null}
        {blocoDasNotas}
        <div className="grid gap-3 rounded-2xl border bg-card p-4 text-base">
          <p>{t("Esta ação ainda não está na lista de Tarefas.")}</p>
          {podeEditar ? (
            <button
              type="button"
              disabled={criando}
              onClick={async () => {
                setCriando(true);
                setCriada(await aoCriarTarefa(item.id));
                setCriando(false);
              }}
              className="min-h-11 rounded-xl bg-primary px-4 text-base font-medium text-primary-foreground disabled:opacity-50 sm:w-fit"
            >
              {criando ? t("Criando…") : t("Criar em Tarefas")}
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
