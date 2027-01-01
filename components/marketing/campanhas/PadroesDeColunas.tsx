"use client";

import { useState, type FormEvent } from "react";

import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useT } from "@/hooks/i18n/useT";
import type { PadroesDeColunasDaTela } from "@/hooks/marketing/usePadroesDeColunas";
import { DotsThree, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const BOTAO =
  "inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium whitespace-nowrap hover:bg-secondary sm:h-9";

/**
 * A fila de padrões de colunas do Dia a dia: um clique troca a tabela inteira. Mostra também o
 * que fazer com as mudanças que ainda não foram salvas.
 */
export function PadroesDeColunas({
  padroes,
  podeEditar,
}: {
  padroes: PadroesDeColunasDaTela;
  podeEditar: boolean;
}) {
  const t = useT();
  const { confirmar, dialogo } = useConfirmar();
  /** O diálogo do nome: `id` nulo = criar um padrão novo. */
  const [nomeando, setNomeando] = useState<{ id: string | null; nome: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const aberto = padroes.lista.find((p) => p.id === padroes.ativo)!;

  async function aoEnviar(e: FormEvent) {
    e.preventDefault();
    const nome = nomeando?.nome.trim();
    if (!nomeando || !nome || salvando) return;
    setSalvando(true);
    const deuCerto = nomeando.id
      ? await padroes.renomear(nomeando.id, nome)
      : await padroes.criar(nome);
    setSalvando(false);
    if (deuCerto) setNomeando(null);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={t("Padrões de colunas")}
        className="flex flex-wrap items-center gap-2"
      >
        {padroes.lista.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === padroes.ativo}
            onClick={() => padroes.escolher(p.id)}
            className={cn(
              BOTAO,
              p.id === padroes.ativo &&
                "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
            )}
          >
            <span className="max-w-48 truncate">{p.deFabrica ? t(p.nome) : p.nome}</span>
          </button>
        ))}
      </div>

      {aberto.deFabrica ? null : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`${t("Opções do padrão")} ${aberto.nome}`}
              className={cn(BOTAO, "w-11 justify-center px-0 sm:w-9")}
            >
              <DotsThree size={18} weight="bold" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {aberto.editavel ? (
              <>
                <DropdownMenuItem
                  onSelect={() => setNomeando({ id: aberto.id, nome: aberto.nome })}
                >
                  {t("Renomear")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="text-destructive"
                  onSelect={async () => {
                    const ok = await confirmar(
                      `${t("Apagar o padrão")} "${aberto.nome}"? ${t("Ele some para todos da empresa. Os números não mudam.")}`,
                      t("Apagar"),
                    );
                    if (ok) await padroes.apagar(aberto.id);
                  }}
                >
                  {t("Apagar")}
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onSelect={() => void padroes.tirarDaMinhaLista(aberto.id)}>
                {t("Tirar da minha lista")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      {podeEditar ? (
        <button
          type="button"
          onClick={() => setNomeando({ id: null, nome: "" })}
          className={cn(BOTAO, "border-dashed")}
        >
          <Plus size={14} aria-hidden />
          {t("Novo padrão")}
        </button>
      ) : null}

      {padroes.modificado ? (
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-sm text-muted-foreground">
            {t("Colunas mudadas")}
          </span>
          {aberto.editavel ? (
            <button type="button" onClick={padroes.salvarMudancas} className={BOTAO}>
              {t("Salvar mudanças")}
            </button>
          ) : null}
          <button type="button" onClick={padroes.desfazer} className={BOTAO}>
            {t("Desfazer")}
          </button>
        </div>
      ) : null}

      <Dialog open={nomeando !== null} onOpenChange={(v) => !v && setNomeando(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle>{nomeando?.id ? t("Renomear o padrão") : t("Novo padrão")}</DialogTitle>
          <DialogDescription>
            {nomeando?.id
              ? t("O nome muda para todos da empresa.")
              : t(
                  "Salva as colunas que estão na tabela agora, na ordem em que estão. Vale para todas as campanhas deste canal nesta empresa.",
                )}
          </DialogDescription>
          <form onSubmit={aoEnviar} className="grid gap-3">
            <Input
              autoFocus
              aria-label={t("Nome do padrão")}
              placeholder={t("Ex.: Foco em vendas")}
              maxLength={60}
              value={nomeando?.nome ?? ""}
              onChange={(e) => setNomeando((n) => n && { ...n, nome: e.target.value })}
              className="h-11 text-base"
            />
            <Button type="submit" disabled={salvando || !nomeando?.nome.trim()} className="h-11">
              {salvando ? t("Salvando...") : t("Salvar")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {dialogo}
    </div>
  );
}
