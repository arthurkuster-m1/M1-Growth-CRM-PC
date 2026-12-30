"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { usePalavrasDaAgenda } from "@/hooks/agenda/usePalavrasDaAgenda";
import { useT } from "@/hooks/i18n/useT";
import type { PedidoDeNovoCompromisso } from "@/lib/agenda/abrir-novo";
import { diasDoEvento, resumoDoEvento, type PeriodoDoEvento } from "@/lib/agenda/evento-do-tipo";
import { apiClient } from "@/lib/api/client";

import { CampoDeDataEHora } from "./CampoDeDataEHora";
import {
  QUALQUER_ATENDENTE,
  atendentesDoTipoNaMatriz,
  useAtendentesLivres,
  useMatrizDeAtendentes,
} from "./equipe-hooks";
import { VinculoDaMarcacao } from "./VinculoDaMarcacao";

export type ContextoDeMarcacao = {
  fuso: string;
  tipos: Array<{
    id: string;
    nome: string;
    slug: string;
    duracaoMin: number;
    donoId: string | null;
    /** Os dias do evento; `null` = toda semana. */
    evento?: PeriodoDoEvento[] | null;
    /** O nome da campanha ligada a este tipo. */
    campanha?: string | null;
  }>;
  oportunidades: Array<{
    id: string;
    titulo: string;
    funil: string | null;
    etapa: string | null;
    responsavel_id: string | null;
    /** O tipo ligado à campanha desta oportunidade: já vem escolhido. */
    tipo_da_campanha?: string | null;
  }>;
  responsavel_padrao: { user_id: string; origem: "oportunidade" | "cliente" } | null;
  /** O e-mail da ficha do cliente: é para ele que vai o convite do Google. */
  cliente_email?: string | null;
};

export type PessoaDaEquipe = { user_id: string; role: string; full_name: string | null };

export function usePessoasDaEquipe() {
  return useQuery({
    queryKey: ["agenda", "pessoas-nomes"],
    staleTime: 60_000,
    queryFn: async () =>
      (await apiClient.get<{ data: PessoaDaEquipe[] }>("/api/v1/agenda/pessoas")).data,
  });
}

export function useContextoDeMarcacao(contactId: string, leadId: string) {
  return useQuery({
    queryKey: ["agenda", "contexto-de-marcacao", contactId, leadId],
    staleTime: 15_000,
    queryFn: async () => {
      const qs = new URLSearchParams({
        ...(contactId ? { contact_id: contactId } : {}),
        ...(leadId ? { lead_id: leadId } : {}),
      });
      return (
        await apiClient.get<{ data: ContextoDeMarcacao }>(
          `/api/v1/agenda/contexto-de-marcacao?${qs}`,
        )
      ).data;
    },
  });
}

export const ROTULO_DA_ORIGEM_DO_RESPONSAVEL = {
  oportunidade: "Responsável da oportunidade",
  cliente: "Responsável pelo relacionamento com o cliente",
} as const;

/**
 * O formulário de NOVO compromisso (dentro da página do compromisso): pede o cliente, a
 * oportunidade dele, o tipo de atendimento, a data e o horário e quem atende. O responsável
 * sugerido é o da oportunidade; sem ele, o do relacionamento com o cliente. Dá para trocar aqui
 * sem mexer no CRM nem na oportunidade.
 */
export function FormularioDeNovoCompromisso({
  inicial,
  usuarioId,
  aoCriar,
  aoCancelar,
}: {
  inicial: PedidoDeNovoCompromisso;
  usuarioId: string;
  /** O dia vem em AAAA-MM-DD, no fuso da empresa. */
  aoCriar: (id: string, dia: string) => void;
  aoCancelar: () => void;
}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const qc = useQueryClient();
  const [contactId, setContactId] = React.useState(inicial.contactId ?? "");
  const [conversationId, setConversationId] = React.useState(inicial.conversationId ?? "");
  const [leadId, setLeadId] = React.useState(inicial.leadId ?? "");
  const [tipoId, setTipoId] = React.useState(inicial.eventTypeId ?? "");
  const [quando, setQuando] = React.useState<string | null>(inicial.startsAt ?? null);
  const [responsavelId, setResponsavelId] = React.useState("");
  const [responsavelTocado, setResponsavelTocado] = React.useState(false);
  const [caiuParaQualquer, setCaiuParaQualquer] = React.useState(false);
  const [notas, setNotas] = React.useState("");
  // `null` = ainda não mexeu: vale o e-mail da ficha do cliente.
  const [emailEscrito, setEmailEscrito] = React.useState<string | null>(null);

  // CRM simples: o compromisso é do cliente; não existe oportunidade para escolher.
  const simples = useModeloDeCrm().tipo === "simples";
  const palavras = usePalavrasDaAgenda();
  const contexto = useContextoDeMarcacao(contactId, leadId);
  const pessoas = usePessoasDaEquipe();
  const matriz = useMatrizDeAtendentes();
  const ctx = contexto.data;
  // Sem ninguém escolher, vale o tipo ligado à campanha do lead; senão, o primeiro de toda semana.
  const daCampanha = (
    ctx?.oportunidades.find((o) => o.id === leadId) ?? (simples ? ctx?.oportunidades[0] : undefined)
  )?.tipo_da_campanha;
  const tipo =
    ctx?.tipos.find((x) => x.id === tipoId) ??
    ctx?.tipos.find((x) => x.id === daCampanha) ??
    ctx?.tipos.find((x) => !x.evento) ??
    ctx?.tipos[0] ??
    null;

  // A oportunidade: a escolhida, senão a única/mais recente aberta do cliente.
  React.useEffect(() => {
    if (simples || !ctx || !contactId) return;
    if (leadId && ctx.oportunidades.some((o) => o.id === leadId)) return;
    const padrao = ctx.oportunidades[0]?.id ?? "";
    if (padrao !== leadId) setLeadId(padrao);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctx?.oportunidades, contactId, simples]);

  // O responsável: da oportunidade escolhida (prioridade), senão do cliente, senão do tipo, senão quem marca.
  const daOportunidade = ctx?.oportunidades.find((o) => o.id === leadId)?.responsavel_id ?? null;
  const doTipo = tipo ? atendentesDoTipoNaMatriz(matriz.data, tipo.id) : [];
  const natural = daOportunidade ?? ctx?.responsavel_padrao?.user_id ?? tipo?.donoId ?? usuarioId;
  // No evento atende quem está nele: o responsável do lead só vem escolhido se for um deles.
  const foraDoEvento = Boolean(tipo?.evento) && doTipo.length > 0 && !doTipo.includes(natural);
  const sugerido = foraDoEvento ? QUALQUER_ATENDENTE : natural;
  const origemDoSugerido: keyof typeof ROTULO_DA_ORIGEM_DO_RESPONSAVEL | null = foraDoEvento
    ? null
    : daOportunidade
      ? "oportunidade"
      : ctx?.responsavel_padrao
        ? ctx.responsavel_padrao.origem
        : null;
  React.useEffect(() => {
    if (!responsavelTocado && !caiuParaQualquer) setResponsavelId(sugerido);
  }, [sugerido, responsavelTocado, caiuParaQualquer]);

  const nomeDe = (id: string) =>
    (pessoas.data ?? []).find((p) => p.user_id === id)?.full_name?.trim() || t("Pessoa da equipe");
  const qualquer = responsavelId === QUALQUER_ATENDENTE;

  // Escolhi o HORÁRIO: só os atendentes do tipo que estão livres nele.
  const livres = useAtendentesLivres(tipo?.id ?? null, quando);
  const livresIds = new Set((livres.data ?? []).map((l) => l.user_id));
  const filtrando = Boolean(quando) && livres.isSuccess;
  const pessoasDoTipo = doTipo.length > 0 ? doTipo : (pessoas.data ?? []).map((p) => p.user_id);
  const opcoesDeResponsavel = [
    {
      id: QUALQUER_ATENDENTE,
      rotulo: palavras.essencial
        ? t("Qualquer profissional livre")
        : t("Qualquer atendente (o menos carregado no dia)"),
    },
    ...pessoasDoTipo
      .filter((id) => !filtrando || livresIds.has(id))
      .map((id) => ({ id, rotulo: nomeDe(id) })),
  ];
  const escolhidoNaoFazOTipo =
    Boolean(responsavelId) && !qualquer && doTipo.length > 0 && !doTipo.includes(responsavelId);
  const escolhidoOcupado =
    filtrando && Boolean(responsavelId) && !qualquer && !livresIds.has(responsavelId);
  const quemVaiAtender = qualquer && livres.data?.[0] ? livres.data[0] : null;
  const semGoogle = (id: string) => matriz.data && !matriz.data.com_google.includes(id);

  // O horário escolhido (ou clicado na grade) NUNCA se apaga sozinho. Se o responsável sugerido não
  // está livre nele, a tela passa para "qualquer atendente" (quem estiver livre) e avisa.
  React.useEffect(() => {
    if (
      !responsavelTocado &&
      !caiuParaQualquer &&
      filtrando &&
      responsavelId &&
      responsavelId !== QUALQUER_ATENDENTE &&
      !livresIds.has(responsavelId) &&
      (livres.data?.length ?? 0) > 0
    ) {
      setCaiuParaQualquer(true);
      setResponsavelId(QUALQUER_ATENDENTE);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtrando, responsavelId, responsavelTocado, caiuParaQualquer, livres.data]);

  const emailDaFicha = ctx?.cliente_email ?? "";
  const email = (emailEscrito ?? emailDaFicha).trim();
  const emailMudou = email !== "" && email.toLowerCase() !== emailDaFicha.trim().toLowerCase();
  const emailInvalido = email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const fuso = ctx?.fuso ?? "America/Sao_Paulo";

  const criar = useMutation({
    mutationFn: async () => {
      // O convite vai para o e-mail da ficha: o e-mail novo entra lá antes de marcar.
      if (contactId && emailMudou) {
        await apiClient.patch(`/api/v1/contacts/${contactId}`, { email });
        void qc.invalidateQueries({ queryKey: ["contact", contactId] });
      }
      return apiClient.post<{ data: { id: string } }>("/api/v1/agenda/agendamentos", {
        event_type_id: tipo!.id,
        starts_at: quando!,
        owner_user_id: qualquer ? undefined : responsavelId || undefined,
        distribuir: qualquer || undefined,
        contact_id: contactId || undefined,
        lead_id: leadId || undefined,
        conversation_id: conversationId || undefined,
        notes: notas.trim() || undefined,
      });
    },
    onSuccess: (r) => {
      toast.success(palavras.essencial ? t("Horário marcado.") : t("Compromisso criado."));
      void qc.invalidateQueries({ queryKey: ["agenda"] });
      aoCriar(
        r.data.id,
        new Intl.DateTimeFormat("en-CA", { timeZone: fuso }).format(new Date(quando!)),
      );
    },
    onError: showApiError,
  });

  const pronto = Boolean(
    tipo &&
    quando &&
    responsavelId &&
    !emailInvalido &&
    !escolhidoOcupado &&
    !(qualquer && livres.isSuccess && !quemVaiAtender),
  );

  return (
    <div
      data-testid="formulario-de-novo-compromisso"
      className="grid min-w-0 gap-5 p-4 pt-12 sm:p-6"
    >
      <div>
        <h2 className="text-xl font-semibold">
          {palavras.essencial ? t("Novo agendamento") : t("Novo compromisso")}
        </h2>
        <p className="text-sm text-text-muted">
          {simples
            ? t("Escolha o cliente, depois o dia e o horário.")
            : palavras.essencial
              ? t("Escolha o cliente, o serviço, o dia e o horário.")
              : t("Escolha o cliente e a oportunidade, depois o dia e o horário.")}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <VinculoDaMarcacao
            semConversa
            contactId={contactId}
            conversationId={conversationId}
            onChange={(c, v) => {
              setContactId(c);
              setConversationId(v);
              setLeadId("");
              setEmailEscrito(null);
              setResponsavelTocado(false);
              setCaiuParaQualquer(false);
            }}
          />
        </div>

        {contactId ? (
          <label className="grid gap-1 sm:col-span-2">
            <span className="text-sm font-medium">{t("E-mail do cliente")}</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="off"
              maxLength={200}
              value={emailEscrito ?? emailDaFicha}
              onChange={(e) => setEmailEscrito(e.target.value)}
              placeholder={t("nome@email.com")}
              aria-invalid={emailInvalido}
              className="h-11 w-full rounded-xl border border-border bg-card px-3 text-base outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20 sm:text-sm"
            />
            <span className={emailInvalido ? "text-sm text-error-fg" : "text-sm text-text-muted"}>
              {emailInvalido
                ? t("Confira o e-mail: parece incompleto.")
                : !email
                  ? t("Com o e-mail, o cliente recebe o convite do Google Agenda.")
                  : responsavelId && !qualquer && semGoogle(responsavelId)
                    ? t(
                        "O convite não vai sair: quem atende ainda não conectou o Google. Conecte em Agenda › Configurar.",
                      )
                    : t(
                        "O convite do Google Agenda vai para este e-mail, que fica salvo na ficha.",
                      )}
            </span>
          </label>
        ) : null}

        {simples ? null : (
          <div className="grid gap-1">
            <p className="text-sm font-medium">{t("Oportunidade")}</p>
            <SeletorEmPopup
              rotulo={t("Oportunidade do compromisso")}
              valor={leadId}
              desabilitado={!contactId}
              placeholder={contactId ? undefined : t("Escolha o cliente primeiro")}
              rotuloVazio={t("Sem oportunidade (atendimento ao cliente)")}
              opcoes={(ctx?.oportunidades ?? []).map((o) => ({
                id: o.id,
                rotulo: `${o.titulo}${o.funil ? ` · ${o.funil}` : ""}${o.etapa ? ` › ${o.etapa}` : ""}`,
              }))}
              aoEscolher={(id) => {
                setLeadId(id);
                setResponsavelTocado(false);
                setCaiuParaQualquer(false);
              }}
            />
          </div>
        )}

        <div className="grid gap-1">
          <p className="text-sm font-medium">{t(palavras.servico)}</p>
          <SeletorEmPopup
            rotulo={t(palavras.servico)}
            valor={tipo?.id ?? ""}
            opcoes={(ctx?.tipos ?? []).map((x) => ({
              id: x.id,
              rotulo: `${x.nome} · ${x.duracaoMin} min`,
            }))}
            aoEscolher={(id) => {
              setTipoId(id);
              setResponsavelTocado(false);
              setCaiuParaQualquer(false);
            }}
          />
          {tipo?.evento ? (
            <p className="text-sm text-text-muted">Evento: {resumoDoEvento(tipo.evento)}</p>
          ) : null}
          {tipo?.campanha ? (
            <p className="text-sm text-text-muted" data-testid="campanha-do-tipo">
              Conta na campanha {tipo.campanha}
            </p>
          ) : null}
        </div>

        <div className="grid gap-1">
          <p className="text-sm font-medium">{t("Data e horário")}</p>
          <CampoDeDataEHora
            valor={quando}
            fuso={fuso}
            tag={tag}
            aoEscolher={setQuando}
            rotulo={t("Data e horário do compromisso")}
            desabilitado={!tipo}
            horariosLivres={
              tipo
                ? {
                    eventTypeId: tipo.id,
                    ownerId: responsavelId || null,
                    dias: tipo.evento ? diasDoEvento(tipo.evento) : undefined,
                  }
                : undefined
            }
          />
          <p className="text-xs text-text-muted">
            {palavras.essencial
              ? t("Aparecem só os horários livres do profissional escolhido.")
              : t("Aparecem só os horários livres do responsável escolhido.")}
          </p>
        </div>

        <div className="grid gap-1">
          <p className="text-sm font-medium">{t(palavras.profissional)}</p>
          <SeletorEmPopup
            rotulo={t(palavras.profissional)}
            valor={responsavelId}
            opcoes={opcoesDeResponsavel}
            aoEscolher={(id) => {
              setResponsavelId(id);
              setResponsavelTocado(true);
            }}
          />
          <p className="text-xs text-text-muted">
            {responsavelTocado
              ? simples
                ? t("Só este compromisso muda.")
                : t(
                    "Só este compromisso muda: o CRM e a oportunidade continuam com o responsável deles.",
                  )
              : origemDoSugerido
                ? t(ROTULO_DA_ORIGEM_DO_RESPONSAVEL[origemDoSugerido])
                : palavras.essencial
                  ? t("Quem costuma fazer este serviço")
                  : t("Responsável do tipo de atendimento")}
          </p>
          {filtrando ? (
            <p className="text-xs text-text-muted">
              {caiuParaQualquer
                ? palavras.essencial
                  ? t(
                      "O profissional sugerido não está livre neste horário: vai atender quem estiver livre.",
                    )
                  : t(
                      "O responsável sugerido não está livre neste horário: vai atender quem estiver livre.",
                    )
                : t("Mostrando só quem está livre no horário escolhido.")}
            </p>
          ) : null}
          {quemVaiAtender ? (
            <p className="text-xs text-text-muted" data-testid="quem-vai-atender">
              {t("Vai atender")}: {nomeDe(quemVaiAtender.user_id)} ({quemVaiAtender.carga}{" "}
              {t("no dia")})
            </p>
          ) : null}
          {escolhidoNaoFazOTipo ? (
            <p className="text-xs text-warning-fg">
              {palavras.essencial
                ? t("Esta pessoa não costuma fazer este serviço, mas dá para marcar.")
                : t(
                    'Esta pessoa não está na lista de atendentes deste tipo. Dá para marcar, ou escolha "Qualquer atendente".',
                  )}
            </p>
          ) : null}
          {escolhidoOcupado ? (
            <p className="text-xs text-error-fg">
              {t("Esta pessoa não está livre neste horário.")}
            </p>
          ) : null}
          {!palavras.essencial && responsavelId && !qualquer && semGoogle(responsavelId) ? (
            <p className="text-xs text-text-muted">
              {t("Sem Google conectado: este compromisso fica só na agenda do app.")}
            </p>
          ) : null}
        </div>

        <label className="grid gap-1 sm:col-span-2">
          <span className="text-sm font-medium">{t("Anotações")}</span>
          <textarea
            value={notas}
            maxLength={2000}
            onChange={(e) => setNotas(e.target.value)}
            placeholder={t("Contexto para quem vai atender (opcional).")}
            className="min-h-20 w-full resize-y rounded-2xl border border-border bg-card px-3 py-2.5 text-sm outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20"
          />
        </label>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="rounded-xl" onClick={aoCancelar}>
          {t("Cancelar")}
        </Button>
        <Button
          type="button"
          className="rounded-xl"
          disabled={!pronto || criar.isPending}
          data-testid="criar-compromisso"
          onClick={() => criar.mutate()}
        >
          {criar.isPending
            ? t("Criando…")
            : palavras.essencial
              ? t("Marcar horário")
              : t("Criar compromisso")}
        </Button>
      </div>
    </div>
  );
}
