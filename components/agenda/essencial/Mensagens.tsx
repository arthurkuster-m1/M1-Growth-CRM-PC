"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import type { SituacaoDasMensagens } from "@/app/api/v1/agenda/mensagens/route";
import { QrDialog } from "@/components/connections/QrDialog";
import { telefoneNaTela } from "@/components/crm-simples/pecas";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { useChannelSessions, type ChannelSession } from "@/hooks/channels/useChannelSessions";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import {
  ANTECEDENCIAS,
  PEDIDO_DE_RESPOSTA,
  preencherMensagem,
  quandoPorExtenso,
  VARIAVEIS,
  type MensagensDaAgenda,
} from "@/lib/agenda/mensagens";
import { apiClient } from "@/lib/api/client";
import { roleAtLeast } from "@/lib/auth/types";
import { CHANNEL_PROVIDER_SOCIAL } from "@/lib/channels/capabilities";
import { randomId } from "@/lib/random-id";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { WhatsappLogo } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { CAMPO, CARTAO } from "./dados";
import { Estado, Pilula, Rotulo } from "./Partes";

const ROTA = "/api/v1/agenda/mensagens";
const CHAVE = ["agenda", "essencial", "mensagens"];

/** O WhatsApp da empresa e as duas mensagens que o cliente recebe sozinho. */
export function Mensagens() {
  const qc = useQueryClient();
  const consulta = useQuery({
    queryKey: CHAVE,
    queryFn: async () => (await apiClient.get<{ data: SituacaoDasMensagens }>(ROTA)).data,
  });
  const canais = useChannelSessions({ refetchInterval: 15_000 });
  const numeros = (canais.data ?? []).filter((c) => c.provider !== CHANNEL_PROVIDER_SOCIAL);
  const noAr = numeros.find((c) => c.status === "WORKING") ?? null;
  const emTeste = noAr !== null && (consulta.data?.em_teste.includes(noAr.id) ?? false);

  return (
    <div className="grid gap-3">
      <Estado
        carregando={consulta.isPending || canais.isLoading}
        erro={consulta.isError || canais.isError}
        aoTentar={() => {
          void consulta.refetch();
          void qc.invalidateQueries({ queryKey: ["channel-sessions"] });
        }}
        vazio={null}
      >
        {consulta.data ? (
          <>
            <CartaoDoWhatsApp
              numero={noAr ?? numeros[0] ?? null}
              servico={consulta.data.servico_de_whatsapp}
            />
            {emTeste ? <CartaoDeLiberar canal={noAr.id} /> : null}
            <Formulario
              situacao={consulta.data}
              falta={
                noAr === null
                  ? "As mensagens só saem depois que o WhatsApp da empresa estiver conectado."
                  : emTeste
                    ? "As mensagens só saem depois que o envio automático for liberado, no aviso acima."
                    : null
              }
            />
          </>
        ) : null}
      </Estado>
    </div>
  );
}

function CartaoDoWhatsApp({
  numero,
  servico,
}: {
  numero: ChannelSession | null;
  servico: boolean;
}) {
  const qc = useQueryClient();
  const org = useActiveOrg();
  const administra = roleAtLeast(org?.role, "admin");
  const [pareando, setPareando] = React.useState<string | null>(null);
  const [desconectando, setDesconectando] = React.useState(false);
  // Repetir o clique depois de uma falha retoma a mesma conexão, em vez de criar outra.
  const chave = React.useRef<string | null>(null);
  const recarregar = React.useCallback(
    () => void qc.invalidateQueries({ queryKey: ["channel-sessions"] }),
    [qc],
  );
  const noAr = numero?.status === "WORKING";

  const conectar = useMutation({
    mutationFn: async () => {
      if (numero) {
        await apiClient.post(`/api/v1/channel-sessions/${numero.id}/reconnect`, {});
        return numero.id;
      }
      const r = await apiClient.post<{ data: ChannelSession }>(
        "/api/v1/channel-sessions",
        {},
        { idempotencyKey: (chave.current ??= randomId()), timeoutMs: 120_000 },
      );
      chave.current = null;
      return r.data.id;
    },
    onSuccess: setPareando,
    onError: showApiError,
    onSettled: recarregar,
  });
  const desconectar = useMutation({
    mutationFn: () => apiClient.delete(`/api/v1/channel-sessions/${numero!.id}`),
    onSuccess: () => {
      toast.success("WhatsApp desconectado.");
      setDesconectando(false);
    },
    onError: showApiError,
    onSettled: recarregar,
  });

  return (
    <section
      aria-labelledby="whatsapp-da-empresa"
      className={cn(CARTAO, "flex flex-wrap items-center gap-3")}
      data-testid="whatsapp-da-empresa"
    >
      <span
        aria-hidden
        className={cn(
          "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
          noAr ? "bg-success-bg text-success-fg" : "bg-secondary text-muted-foreground",
        )}
      >
        <WhatsappLogo size={24} weight="fill" />
      </span>
      <div className="min-w-0 flex-1 basis-52">
        <h3 id="whatsapp-da-empresa" className="text-base font-semibold">
          {noAr
            ? "WhatsApp conectado"
            : numero
              ? "WhatsApp desconectado"
              : "Conecte o WhatsApp da empresa"}
        </h3>
        <p className="text-sm text-muted-foreground">
          {noAr
            ? `As mensagens saem do ${numero.phone_number ? telefoneNaTela(numero.phone_number) : "número da empresa"}.`
            : !servico
              ? "O serviço de WhatsApp não está ligado neste sistema. Fale com a M1."
              : administra
                ? "As mensagens saem do seu número. O celular continua funcionando normalmente, e quem chamar nele entra na sua lista de clientes."
                : "Peça a quem administra a empresa para conectar o número aqui."}
        </p>
      </div>
      {administra && noAr ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-full px-4 max-sm:w-full"
          onClick={() => setDesconectando(true)}
        >
          Desconectar
        </Button>
      ) : administra && servico ? (
        <Button
          type="button"
          className="min-h-11 rounded-full px-5 max-sm:w-full"
          disabled={conectar.isPending}
          onClick={() => conectar.mutate()}
        >
          {conectar.isPending ? "Preparando…" : numero ? "Reconectar" : "Conectar"}
        </Button>
      ) : null}

      {pareando ? (
        <QrDialog
          sessionId={pareando}
          title="Conectar o WhatsApp"
          wahaConfigured={servico}
          onClose={() => {
            setPareando(null);
            recarregar();
          }}
          onConnected={recarregar}
          onForcePair={async (id) => {
            await apiClient.post(`/api/v1/channel-sessions/${id}/reconnect`, { force: true });
            recarregar();
          }}
        />
      ) : null}
      {desconectando ? (
        <Dialog open onOpenChange={(aberto) => !aberto && setDesconectando(false)}>
          <DialogContent className="max-w-md rounded-3xl">
            <DialogTitle>Desconectar o WhatsApp?</DialogTitle>
            <DialogDescription className="text-sm">
              Os avisos e lembretes param de sair. Os clientes e os horários continuam guardados, e
              para voltar é só ler o QR Code de novo.
            </DialogDescription>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full px-5"
                onClick={() => setDesconectando(false)}
              >
                Manter conectado
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="min-h-11 rounded-full px-5"
                disabled={desconectar.isPending}
                onClick={() => desconectar.mutate()}
              >
                Desconectar
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

/** Todo número novo nasce em modo de teste: nada automático sai até alguém liberar. */
function CartaoDeLiberar({ canal }: { canal: string }) {
  const qc = useQueryClient();
  const administra = roleAtLeast(useActiveOrg()?.role, "admin");
  const rota = `/api/v1/channel-sessions/${canal}/ai-access`;
  const liberar = useMutation({
    mutationFn: async () => {
      const atual = await apiClient.get<{ data: { test_phone_numbers: string[] } }>(rota);
      await apiClient.patch(rota, {
        mode: "open",
        test_phone_numbers: atual.data.test_phone_numbers,
      });
    },
    onSuccess: () => toast.success("Envio automático liberado."),
    onError: showApiError,
    onSettled: () => void qc.invalidateQueries({ queryKey: CHAVE }),
  });
  return (
    <section
      role="status"
      className={cn(CARTAO, "flex flex-wrap items-center gap-3 border-warning-fg/40 bg-warning-bg")}
      data-testid="liberar-envio"
    >
      <div className="min-w-0 flex-1 basis-60">
        <h3 className="text-base font-semibold">Envio automático ainda bloqueado</h3>
        <p className="text-sm">
          Todo número novo começa assim, para nada sair sem querer.{" "}
          {administra
            ? "Confira os textos abaixo e libere quando estiver tudo certo."
            : "Peça a quem administra a empresa para liberar aqui."}
        </p>
      </div>
      {administra ? (
        <Button
          type="button"
          className="min-h-11 rounded-full px-5 max-sm:w-full"
          disabled={liberar.isPending}
          onClick={() => liberar.mutate()}
        >
          {liberar.isPending ? "Liberando…" : "Liberar envio"}
        </Button>
      ) : null}
    </section>
  );
}

function Formulario({
  situacao,
  falta,
}: {
  situacao: SituacaoDasMensagens;
  /** O que impede o envio agora; nulo quando está tudo pronto. */
  falta: string | null;
}) {
  const qc = useQueryClient();
  const org = useActiveOrg();
  const idioma = useTagDeIdioma();
  const [m, setM] = React.useState<MensagensDaAgenda>(situacao.mensagens);
  const mudou = JSON.stringify(m) !== JSON.stringify(situacao.mensagens);
  const algumaLigada = m.confirmacao.ligada || m.lembrete.ligado;

  const salvar = useMutation({
    mutationFn: () => apiClient.patch<{ data: MensagensDaAgenda }>(ROTA, m),
    onSuccess: (r) => {
      // O servidor apara os espaços: a tela fica com o que foi gravado.
      setM(r.data);
      qc.setQueryData<SituacaoDasMensagens>(CHAVE, (antes) =>
        antes ? { ...antes, mensagens: r.data, salvas: true } : antes,
      );
      toast.success("Mensagens salvas.");
    },
    onError: showApiError,
  });

  // Um horário de exemplo: amanhã, às 14h.
  const [exemplo] = React.useState(() => {
    const d = new Date(Date.now() + 86_400_000);
    d.setHours(14, 0, 0, 0);
    return d;
  });
  const previa = (texto: string) =>
    preencherMensagem(texto, {
      nome: "Ana Souza",
      primeiro_nome: "Ana",
      tipo: "Corte de cabelo",
      quando: quandoPorExtenso(exemplo, fusoUtilizavel(org?.timezone), idioma),
      empresa: org?.name ?? "",
    });

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!salvar.isPending) salvar.mutate();
      }}
    >
      <Mensagem
        id="aviso-de-marcado"
        titulo="Aviso de horário marcado"
        explicacao="Sai logo que o horário é marcado, pela sua equipe ou pela página de agendamento. Se o horário mudar, o cliente recebe o novo."
        ligada={m.confirmacao.ligada}
        aoLigar={(ligada) => setM({ ...m, confirmacao: { ...m.confirmacao, ligada } })}
        texto={m.confirmacao.texto}
        aoEscrever={(texto) => setM({ ...m, confirmacao: { ...m.confirmacao, texto } })}
        previa={previa(m.confirmacao.texto)}
      />
      <Mensagem
        id="lembrete"
        titulo="Lembrete com confirmação"
        explicacao='Pede para o cliente responder 1, 2 ou 3. Quem responde 1 vira "Confirmado" na agenda; quem quer remarcar ou cancelar vira tarefa para o profissional.'
        ligada={m.lembrete.ligado}
        aoLigar={(ligado) => setM({ ...m, lembrete: { ...m.lembrete, ligado } })}
        texto={m.lembrete.texto}
        aoEscrever={(texto) => setM({ ...m, lembrete: { ...m.lembrete, texto } })}
        previa={`${previa(m.lembrete.texto)}\n\n${PEDIDO_DE_RESPOSTA}`}
      >
        <Rotulo titulo="Quando enviar (pode escolher mais de um)">
          <div className="flex flex-wrap gap-2">
            {ANTECEDENCIAS.map((a) => {
              const escolhidas = m.lembrete.antecedencias;
              const ligada = escolhidas.includes(a.minutos);
              return (
                <Pilula
                  key={a.minutos}
                  ligada={ligada}
                  aoClicar={() => {
                    // Sempre fica ao menos um: para não enviar nada existe a chave acima.
                    if (ligada && escolhidas.length === 1) return;
                    setM({
                      ...m,
                      lembrete: {
                        ...m.lembrete,
                        antecedencias: ligada
                          ? escolhidas.filter((x) => x !== a.minutos)
                          : [...escolhidas, a.minutos],
                      },
                    });
                  }}
                >
                  {a.rotulo}
                </Pilula>
              );
            })}
          </div>
        </Rotulo>
      </Mensagem>

      <div className={cn(CARTAO, "flex flex-wrap items-center gap-3")}>
        <p
          className={cn(
            "min-w-0 flex-1 basis-60 text-sm",
            algumaLigada && falta ? "text-warning-fg" : "text-muted-foreground",
          )}
        >
          {algumaLigada && falta
            ? falta
            : "As mensagens saem das 7h às 22h. O que cair fora disso espera a manhã seguinte, se ainda der tempo."}
        </p>
        <Button
          type="submit"
          className="min-h-11 rounded-full px-6 max-sm:w-full"
          disabled={
            !mudou || salvar.isPending || !m.confirmacao.texto.trim() || !m.lembrete.texto.trim()
          }
        >
          {salvar.isPending ? "Salvando…" : "Salvar mensagens"}
        </Button>
      </div>
    </form>
  );
}

function Mensagem({
  id,
  titulo,
  explicacao,
  ligada,
  aoLigar,
  texto,
  aoEscrever,
  previa,
  children,
}: {
  id: string;
  titulo: string;
  explicacao: string;
  ligada: boolean;
  aoLigar: (v: boolean) => void;
  texto: string;
  aoEscrever: (v: string) => void;
  previa: string;
  children?: React.ReactNode;
}) {
  const campo = React.useRef<HTMLTextAreaElement>(null);
  const inserir = (chave: string) => {
    const el = campo.current;
    const [de, ate] = el ? [el.selectionStart, el.selectionEnd] : [texto.length, texto.length];
    aoEscrever(`${texto.slice(0, de)}{{${chave}}}${texto.slice(ate)}`);
    el?.focus();
  };
  return (
    <section aria-labelledby={`${id}-titulo`} className={cn(CARTAO, "grid gap-4")} data-testid={id}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`${id}-titulo`} className="text-base font-semibold">
            {titulo}
          </h3>
          <p className="text-sm text-muted-foreground">{explicacao}</p>
        </div>
        <span className="grid min-h-11 min-w-11 shrink-0 place-items-center">
          <Switch checked={ligada} onCheckedChange={aoLigar} aria-label={titulo} />
        </span>
      </div>
      {ligada ? (
        <>
          {children}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Rotulo titulo="Mensagem">
              <textarea
                ref={campo}
                aria-label={`Texto: ${titulo}`}
                className={cn(CAMPO, "h-auto min-h-48 resize-y py-2.5")}
                maxLength={800}
                value={texto}
                onChange={(e) => aoEscrever(e.target.value)}
              />
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                Incluir:
                {VARIAVEIS.map((v) => (
                  <button
                    key={v.chave}
                    type="button"
                    onClick={() => inserir(v.chave)}
                    className="min-h-11 rounded-full border border-border bg-card px-3 text-foreground hover:bg-secondary"
                  >
                    {v.rotulo}
                  </button>
                ))}
              </div>
            </Rotulo>
            <Rotulo titulo="Como o cliente recebe">
              <p className="rounded-2xl rounded-tl-sm bg-success-bg p-4 text-base break-words whitespace-pre-wrap text-foreground">
                {previa}
              </p>
            </Rotulo>
          </div>
        </>
      ) : null}
    </section>
  );
}
