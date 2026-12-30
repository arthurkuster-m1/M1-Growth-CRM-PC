"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { AnonymizeDialog } from "@/components/contacts/AnonymizeDialog";
import { ExcluirLeadDialog } from "@/components/contacts/ficha/ExcluirLeadDialog";
import { MergeDialog } from "@/components/contacts/MergeDialog";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { AdicionarNaListaDialog } from "@/components/listas/AdicionarNaListaDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DialButton } from "@/components/voice/DialButton";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import {
  useMarkPersonalContact,
  useUnmarkPersonalContact,
} from "@/hooks/contacts/usePersonalContact";
import { useUnblockContact } from "@/hooks/contacts/useUnblockContact";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import type { Contact } from "@/lib/types/contacts";
import { DotsThree } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const ITEM =
  "flex min-h-11 w-full items-center rounded-lg px-3 py-2 text-left text-sm hover:bg-secondary disabled:opacity-60 sm:min-h-9";

type Janela =
  "campanha" | "lista" | "juntar" | "excluir" | "pessoal" | "desbloquear" | "apagar-dados";

/** O "Mais" da Ficha única: tudo o que se usa de vez em quando, com o que apaga no fim. */
export function MenuDaFichaUnica({
  contact,
  nome,
  podeEditar,
  podeGerir,
  ehAdmin,
  simples = false,
  isMql = false,
  aoAlternarMql,
  instagram = null,
  conversaParaVideo = null,
  aoCriarNegocio,
  aoPerder,
  aoExcluirNegocio,
  classeDoBotao,
}: {
  contact: Contact;
  nome: string;
  podeEditar: boolean;
  /** Gerente em diante: campanha, juntar repetidos e contato pessoal. */
  podeGerir: boolean;
  ehAdmin: boolean;
  /** A ficha do plano Essencial: sem negócio, MQL, lista nem contato pessoal. */
  simples?: boolean;
  isMql?: boolean;
  aoAlternarMql?: () => void;
  instagram?: string | null;
  /** A conversa em que a videochamada é aberta (nulo = sem conversa ou sem vídeo ligado). */
  conversaParaVideo?: string | null;
  aoCriarNegocio?: () => void;
  aoPerder?: () => void;
  aoExcluirNegocio?: () => void;
  classeDoBotao: string;
}) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const [janela, setJanela] = useState<Janela | null>(null);
  const fechar = () => setJanela(null);
  const temCampanhas = usePlanoAbre("/api/v1/demand-campaigns");
  const desbloquear = useUnblockContact(contact.id);
  const marcarPessoal = useMarkPersonalContact(contact.id);
  const desmarcarPessoal = useUnmarkPersonalContact(contact.id);

  const item = (rotulo: string, acao: () => void, perigo = false): ReactNode => (
    <button
      type="button"
      className={cn(ITEM, perigo && "text-error-fg")}
      onClick={() => {
        // O menu fecha antes: um diálogo aberto por cima dele perderia o foco.
        setAberto(false);
        acao();
      }}
    >
      {rotulo}
    </button>
  );

  return (
    <>
      <Popover open={aberto} onOpenChange={setAberto}>
        <PopoverTrigger asChild>
          <button type="button" className={classeDoBotao}>
            <DotsThree size={18} weight="bold" aria-hidden />
            {t("Mais")}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="max-h-[60dvh] w-64 overflow-y-auto p-1.5">
          {podeEditar ? (
            <>
              {aoCriarNegocio ? item(t("Novo negócio"), aoCriarNegocio) : null}
              {aoAlternarMql
                ? item(isMql ? t("Desmarcar MQL") : t("Marcar como MQL"), aoAlternarMql)
                : null}
              {aoPerder ? item(t("Marcar como perdido"), aoPerder) : null}
            </>
          ) : null}
          {instagram ? (
            <a href={instagram} target="_blank" rel="noopener noreferrer" className={ITEM}>
              Instagram
            </a>
          ) : null}
          {conversaParaVideo ? (
            <Link href={`/app/inbox?id=${conversaParaVideo}`} className={ITEM}>
              {t("Videochamada (no Inbox)")}
            </Link>
          ) : null}
          {simples ? null : (
            <DialButton contactId={contact.id} hasPhone={Boolean(contact.phone_number)} />
          )}
          {podeEditar ? (
            <>
              {simples ? null : item(t("Adicionar à lista"), () => setJanela("lista"))}
              {podeGerir && temCampanhas
                ? item(t("Adicionar em campanha"), () => setJanela("campanha"))
                : null}
              {podeGerir ? item(t("Juntar contatos repetidos"), () => setJanela("juntar")) : null}
              {simples && !podeGerir ? null : <hr className="my-1.5 border-border" />}
              {contact.is_blocked && ehAdmin
                ? item(t("Desbloquear"), () => setJanela("desbloquear"))
                : null}
              {podeGerir && !simples
                ? contact.is_personal
                  ? item(t("Desmarcar pessoal"), () => desmarcarPessoal.mutate())
                  : item(t("Marcar como pessoal"), () => setJanela("pessoal"))
                : null}
              {aoExcluirNegocio ? item(t("Excluir só o negócio"), aoExcluirNegocio, true) : null}
              {item(t("Excluir cliente"), () => setJanela("excluir"), true)}
              {ehAdmin
                ? item(t("Apagar dados (LGPD)"), () => setJanela("apagar-dados"), true)
                : null}
            </>
          ) : null}
        </PopoverContent>
      </Popover>

      {janela === "lista" ? (
        <AdicionarNaListaDialog contatoIds={[contact.id]} onFechar={fechar} onPronto={fechar} />
      ) : null}
      {janela === "campanha" ? (
        <AdicionarEmCampanhaDialog contactId={contact.id} aoFechar={fechar} />
      ) : null}
      <MergeDialog open={janela === "juntar"} onOpenChange={(a) => !a && fechar()} />
      <ExcluirLeadDialog
        contactId={contact.id}
        nome={nome}
        aberto={janela === "excluir"}
        aoFechar={fechar}
      />
      <AnonymizeDialog
        contactId={contact.id}
        open={janela === "apagar-dados"}
        onOpenChange={(a) => !a && fechar()}
      />
      <Confirmar
        aberto={janela === "desbloquear"}
        titulo={t("Desbloquear este contato?")}
        texto={t(
          "Este contato pediu para não receber mais mensagens. Desbloquear volta a permitir campanhas, follow-ups e respostas da IA para ele, e a ação fica registrada na auditoria em seu nome.",
        )}
        acao={t("Desbloquear")}
        aoConfirmar={() => desbloquear.mutate()}
        aoFechar={fechar}
      />
      <Confirmar
        aberto={janela === "pessoal"}
        titulo={t("Marcar este contato como pessoal?")}
        texto={t(
          "O contato sai da operação: conversas fecham, IA, follow-ups, campanha e envios param. O histórico continua no banco e volta à vista ao desmarcar; follow-ups e campanhas cancelados não voltam.",
        )}
        acao={t("Marcar como pessoal")}
        aoConfirmar={() => marcarPessoal.mutate()}
        aoFechar={fechar}
      />
    </>
  );
}

function Confirmar({
  aberto,
  titulo,
  texto,
  acao,
  aoConfirmar,
  aoFechar,
}: {
  aberto: boolean;
  titulo: string;
  texto: string;
  acao: string;
  aoConfirmar: () => void;
  aoFechar: () => void;
}) {
  const t = useT();
  return (
    <AlertDialog open={aberto} onOpenChange={(a) => !a && aoFechar()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{texto}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("Cancelar")}</AlertDialogCancel>
          <AlertDialogAction onClick={aoConfirmar}>{acao}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Coloca este cliente no funil de uma campanha que já existe (entra na primeira etapa). */
function AdicionarEmCampanhaDialog({
  contactId,
  aoFechar,
}: {
  contactId: string;
  aoFechar: () => void;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [gravando, setGravando] = useState(false);
  const campanhas = useQuery({
    queryKey: ["campanhas-para-a-ficha"],
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{
          data: { campanhas: Array<{ id: string; name: string; pipeline_id?: string | null }> };
        }>("/api/v1/demand-campaigns")
      ).data.campanhas,
  });
  const lista = (campanhas.data ?? []).filter((c) => c.pipeline_id);

  async function colocar(id: string) {
    setGravando(true);
    try {
      const r = await apiClient.post<{ data: { adicionados: number } }>(
        `/api/v1/demand-campaigns/${id}/leads-em-lote`,
        { contact_ids: [contactId] },
      );
      await queryClient.invalidateQueries();
      toast.success(
        r.data.adicionados > 0
          ? t("Cliente adicionado na campanha")
          : t("O cliente já estava nesta campanha"),
      );
      aoFechar();
    } catch (e) {
      showApiError(e);
    } finally {
      setGravando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(a) => !a && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Adicionar em campanha")}</DialogTitle>
          <DialogDescription>
            {t("O cliente entra na primeira etapa do funil da campanha, como um negócio novo.")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid max-h-80 gap-2 overflow-y-auto">
          {campanhas.isLoading ? (
            <p className="text-sm text-muted-foreground">{t("Carregando campanhas…")}</p>
          ) : campanhas.isError ? (
            <p className="text-sm text-error-fg">{t("Não foi possível carregar as campanhas.")}</p>
          ) : lista.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("Nenhuma campanha com funil ainda.")}
            </p>
          ) : (
            lista.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={gravando}
                onClick={() => void colocar(c.id)}
                className="min-h-11 rounded-xl border px-3 py-2 text-left text-sm hover:bg-secondary disabled:opacity-60"
              >
                {c.name}
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
