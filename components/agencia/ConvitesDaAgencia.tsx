"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  descreverMotivoDaFalha,
  descreverMotivoDoEmail,
} from "@/app/app/team/invite/_components/motivo-da-falha";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useInviteMembers } from "@/hooks/team/useInviteMembers";
import { useResendInvite } from "@/hooks/team/useResendInvite";
import { useRevokeInvite } from "@/hooks/team/useRevokeInvite";
import { useTeamInvites, type TeamInvite } from "@/hooks/team/useTeamInvites";
import { copyToClipboard } from "@/lib/clipboard";
import type { Role } from "@/lib/schemas/team";
import { ArrowsClockwise, Copy, UserPlus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const PAPEIS: ReadonlyArray<{ id: Role; rotulo: string; explica: string }> = [
  {
    id: "agent",
    rotulo: "Atendente",
    explica: "Trabalha no dia a dia: conversas, leads, tarefas e agenda.",
  },
  {
    id: "manager",
    rotulo: "Gestor",
    explica: "Tudo do atendente, mais relatórios, equipe e configurações do trabalho.",
  },
  {
    id: "admin",
    rotulo: "Admin",
    explica: "Controle total da empresa da agência, inclusive convidar e remover pessoas.",
  },
];

const rotuloDoPapel = (papel: string) =>
  PAPEIS.find((p) => p.id === papel)?.rotulo ?? (papel === "viewer" ? "Só visualiza" : papel);

async function copiarLink(url: string) {
  if (await copyToClipboard(url)) toast.success("Link do convite copiado.");
  else toast.error("Não foi possível copiar o link.");
}

const dataCurta = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/**
 * Convidar funcionários sem sair do Modo agência › Equipe. A pessoa entra na empresa da agência (a
 * ativa); quando aceita, aparece na tabela logo abaixo para receber os clientes. As rotas são as
 * mesmas da Equipe da empresa (`/api/v1/team/*`), que conferem o papel de novo.
 */
export function ConvitesDaAgencia({ agencia }: { agencia: string }) {
  const [aberto, setAberto] = useState(false);
  const [cancelando, setCancelando] = useState<TeamInvite | null>(null);
  const convites = useTeamInvites();
  const reenviar = useResendInvite();
  const revogar = useRevokeInvite();
  const emAberto = (convites.data?.data ?? []).filter(
    (c) => c.status === "pendente" || c.status === "expirado",
  );

  return (
    <section className="grid gap-4 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">Convidar funcionários</h2>
          <p className="text-sm text-muted-foreground">
            A pessoa entra na equipe de {agencia}. Quando aceitar, ela aparece na tabela abaixo para
            você escolher os clientes dela.
          </p>
        </div>
        <Button
          type="button"
          className="h-11 gap-2 rounded-full max-sm:w-full"
          onClick={() => setAberto(true)}
        >
          <UserPlus size={18} weight="bold" aria-hidden />
          Convidar funcionário
        </Button>
      </div>

      {convites.isError ? (
        <p className="text-sm text-destructive">Não foi possível carregar os convites enviados.</p>
      ) : emAberto.length > 0 ? (
        <div className="grid gap-2">
          <h3 className="text-sm font-semibold">Aguardando resposta ({emAberto.length})</h3>
          <ul className="grid gap-2">
            {emAberto.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium break-all">{c.email}</p>
                  <p
                    className={cn(
                      "text-sm text-muted-foreground",
                      c.status === "expirado" && "text-destructive",
                    )}
                  >
                    {rotuloDoPapel(c.role)} ·{" "}
                    {c.status === "expirado"
                      ? "Convite vencido, reenvie para valer de novo"
                      : `Vale até ${dataCurta(c.expires_at)}`}
                    {c.email_dispatched ? "" : " · O e-mail não saiu, mande o link"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.accept_url && c.status === "pendente" ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 gap-2 rounded-full"
                      onClick={() => void copiarLink(c.accept_url!)}
                    >
                      <Copy size={16} aria-hidden />
                      Copiar link
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 gap-2 rounded-full"
                    disabled={reenviar.isPending}
                    onClick={() =>
                      reenviar.mutate(c.id, {
                        onSuccess: (r) =>
                          r.data.email_dispatched
                            ? toast.success("Convite reenviado.")
                            : toast.warning(
                                "Convite renovado, mas o e-mail não saiu. Copie o link e mande pelo WhatsApp.",
                              ),
                      })
                    }
                  >
                    <ArrowsClockwise size={16} aria-hidden />
                    Reenviar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 rounded-full text-destructive hover:text-destructive"
                    onClick={() => setCancelando(c)}
                  >
                    Cancelar convite
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-w-md">
          {/* Desmonta ao fechar: o próximo convite começa em branco. */}
          <FormularioDeConvite agencia={agencia} aoFechar={() => setAberto(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={!!cancelando} onOpenChange={(o) => !o && setCancelando(null)}>
        <DialogContent className="max-w-md">
          <DialogTitle>Cancelar convite</DialogTitle>
          <DialogDescription>
            O link enviado para {cancelando?.email} para de funcionar. Você pode convidar de novo
            depois.
          </DialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              className="h-11 rounded-full"
              onClick={() => setCancelando(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11 rounded-full"
              disabled={revogar.isPending}
              onClick={() =>
                cancelando &&
                revogar.mutate(cancelando.id, {
                  onSuccess: () => {
                    toast.success("Convite cancelado.");
                    setCancelando(null);
                  },
                })
              }
            >
              Cancelar convite
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

interface ConviteCriado {
  email: string;
  accept_url: string;
  email_dispatched: boolean;
  email_error?: string;
}

function FormularioDeConvite({ agencia, aoFechar }: { agencia: string; aoFechar: () => void }) {
  const [email, setEmail] = useState("");
  const [papel, setPapel] = useState<Role>("agent");
  const [criado, setCriado] = useState<ConviteCriado | null>(null);
  const convidar = useInviteMembers();

  if (criado) {
    return (
      <>
        <DialogTitle>{criado.email_dispatched ? "Convite enviado" : "Convite criado"}</DialogTitle>
        <DialogDescription>
          {criado.email_dispatched
            ? `Mandamos o convite para ${criado.email}. Se preferir, mande também o link abaixo.`
            : `O e-mail para ${criado.email} não saiu. ${descreverMotivoDoEmail(criado.email_error)} Copie o link e mande pelo WhatsApp.`}
        </DialogDescription>
        <code className="rounded-xl border bg-card p-3 text-sm break-all">{criado.accept_url}</code>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2 rounded-full"
            onClick={() => void copiarLink(criado.accept_url)}
          >
            <Copy size={16} aria-hidden />
            Copiar link
          </Button>
          <Button type="button" className="h-11 rounded-full" onClick={aoFechar}>
            Pronto
          </Button>
        </div>
      </>
    );
  }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await convidar.mutateAsync({
        invitations: [{ email: email.trim().toLowerCase(), role: papel }],
      });
      const falha = r.data.failed[0];
      if (falha) toast.error(descreverMotivoDaFalha(falha.reason));
      else setCriado(r.data.sent[0] ?? null);
    } catch {
      // `useInviteMembers` já mostra o erro
    }
  };

  return (
    <>
      <DialogTitle>Convidar funcionário</DialogTitle>
      <DialogDescription>
        A pessoa recebe um link para entrar na equipe de {agencia}.
      </DialogDescription>
      <form onSubmit={enviar} className="grid gap-4">
        <label className="grid gap-1 text-sm font-medium">
          E-mail
          <input
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nome@empresa.com"
            className="h-11 w-full rounded-xl border bg-card px-3 text-base font-normal"
          />
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium">O que ela pode fazer</legend>
          {PAPEIS.map((p) => (
            <label
              key={p.id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-3",
                papel === p.id && "border-primary ring-1 ring-primary",
              )}
            >
              <input
                type="radio"
                name="papel"
                value={p.id}
                checked={papel === p.id}
                onChange={() => setPapel(p.id)}
                className="mt-1 size-4 accent-primary"
              />
              <span className="min-w-0">
                <span className="block text-sm font-medium">{p.rotulo}</span>
                <span className="block text-sm text-muted-foreground">{p.explica}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
            Cancelar
          </Button>
          <Button type="submit" className="h-11 rounded-full" disabled={convidar.isPending}>
            {convidar.isPending ? "Enviando…" : "Enviar convite"}
          </Button>
        </div>
      </form>
    </>
  );
}
