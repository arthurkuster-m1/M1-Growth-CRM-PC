"use client";

import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { AgendarNaProspeccao } from "@/components/clientes/AgendarNaProspeccao";
import { BotaoWhatsApp } from "@/components/clientes/BotaoWhatsApp";
import { useAbordagensDasCampanhas } from "@/components/clientes/ConfigDaProspeccaoDialog";
import { ComentarioRapido } from "@/components/clientes/ComentarioRapido";
import { ConfirmarDataDaProximaAcao } from "@/components/clientes/ConfirmarDataDaProximaAcao";
import { CampoInline } from "@/components/contacts/ficha/CampoInline";
import { telefoneE164 } from "@/components/leads/FichaDoLead";
import { CampoDeData } from "@/components/motor/CalendarioDePeriodo";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao, type OpcaoDoSeletor } from "@/components/motor/SeletorDeOpcao";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { rotuloDoMeio } from "@/components/marketing/campanhas/rotulos";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { atrasoEmDias, type PassoDeHoje } from "@/lib/cadencia/hoje";
import { aplicarResultadoRapido } from "@/lib/leads/aplicar-resultado-rapido";
import type { ConfigDaProspeccao } from "@/lib/leads/config-de-prospeccao";
import { aplicarVariaveis } from "@/lib/leads/mensagem-de-prospeccao";
import {
  resultadosAtivosDaConfig,
  type ResultadoDaProspeccao,
} from "@/lib/leads/config-de-prospeccao";
import { etapaDoResultado } from "@/lib/leads/proxima-etapa";
import { somarDiasUteis } from "@/lib/leads/resultados-rapidos";
import { ATALHO_ANTERIOR, ATALHO_PROXIMO, direcaoDoAtalho } from "@/lib/ui/atalho-de-navegacao";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  CaretDown,
  Check,
  InstagramLogo,
  Phone,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

export interface LeadDaProspeccao {
  chave: string;
  leadId: string;
  contactId: string;
  funilId: string;
  funilNome: string;
  etapaId: string;
  campanhaId: string | null;
  nome: string;
  titulo: string;
  telefone: string | null;
  email: string | null;
  instagram: string | null;
  conversaId: string | null;
  produto: string;
  campanha: string;
  responsavel: string;
  comentarios: string;
  proximaAcao: string;
  proximaAcaoEm: string | null;
  tentativas: number;
  ultimaTentativa: string | null;
}

type Resultado = ResultadoDaProspeccao;
const hojeIso = () => new Intl.DateTimeFormat("en-CA").format(new Date());
const MEIO_DO_TIPO = {
  ligacao: "ligacao",
  whatsapp: "whatsapp",
  instagram: "instagram",
  outro: "",
} as const;

/**
 * O MODO PROSPECÇÃO: o lead da vez numa tela só, sobre a lista que está filtrada na tabela. O
 * resultado da ligação registra na linha do tempo (quem atendeu precisa dizer o que foi
 * conversado) e a tela FICA no mesmo lead, para definir a próxima ação antes de seguir.
 *
 * No alto, sempre: status, telefone, e-mail e o comentário de uma linha. Embaixo, fixa, a barra
 * verde de Voltar e Avançar.
 *
 * Atalhos: 1–9 e 0 (o décimo) resultado · Alt+J, → ou N próximo · Alt+K, ← ou P anterior.
 */
export function ModoProspeccao({
  itens: itensDaLista,
  config,
  etapasDe,
  aoMoverEtapa,
  aoFechar,
  aoPerder,
  aoAbrirOportunidade,
  passosDeCadencia,
  fichaUnica = false,
}: {
  itens: LeadDaProspeccao[];
  config: ConfigDaProspeccao;
  etapasDe: (funilId: string) => OpcaoDoSeletor[];
  aoMoverEtapa: (item: LeadDaProspeccao, etapaId: string) => void;
  aoFechar: () => void;
  aoPerder: (item: LeadDaProspeccao) => void;
  aoAbrirOportunidade: (item: LeadDaProspeccao) => void;
  /** O passo de cadência que cada lead tem para hoje (pelo id do lead). */
  passosDeCadencia?: ReadonlyMap<string, PassoDeHoje>;
  /** Lista única: cliente e negócio moram na mesma ficha, então há um botão só. */
  fichaUnica?: boolean;
}) {
  const t = useT();
  const temInbox = usePlanoAbre("/app/inbox");
  const qc = useQueryClient();
  // A ordem é a de quando a sessão começou: registrar um resultado tira o lead da fila "Ligar
  // hoje", mas não pode trocar o lead que está na tela.
  const [aoComecar] = useState(itensDaLista);
  const itens = aoComecar.map((i) => itensDaLista.find((x) => x.chave === i.chave) ?? i);
  const [idx, setIdx] = useState(0);
  const [salvos, setSalvos] = useState<Record<string, Partial<LeadDaProspeccao>>>({});
  const base = itens[idx];
  const item = base ? { ...base, ...salvos[base.chave] } : undefined;
  const [comentarios, setComentarios] = useState(item?.comentarios ?? "");
  const [passo, setPasso] = useState(item?.proximaAcao ?? "");
  const [retornoAberto, setRetornoAberto] = useState(false);
  const [resultadoDoRetorno, setResultadoDoRetorno] = useState<Resultado | null>(null);
  const [dataDoRetorno, setDataDoRetorno] = useState(somarDiasUteis(hojeIso(), 1));
  const [ocupado, setOcupado] = useState(false);
  const [agendando, setAgendando] = useState<Resultado | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [pedindo, setPedindo] = useState<{ r: Resultado; data?: string } | null>(null);
  const [textoDoResultado, setTextoDoResultado] = useState("");
  const [registrado, setRegistrado] = useState<Record<string, string>>({});
  const ultimaChave = useRef<string | null>(null);
  const campoDoPasso = useRef<HTMLInputElement | null>(null);

  const p = config.propriedades;
  const resultadosAtivos = resultadosAtivosDaConfig(config);

  useEffect(() => {
    if (!item || ultimaChave.current === item.chave) return;
    ultimaChave.current = item.chave;
    setComentarios(item.comentarios);
    setPasso(item.proximaAcao);
    setRetornoAberto(false);
  }, [item]);

  const melhor = useQuery({
    queryKey: ["melhor-horario", item?.contactId],
    enabled: Boolean(item) && p.melhorHorario,
    staleTime: 5 * 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { melhor: { faixa: string; base: number } | null } }>(
          `/api/v1/contacts/${item!.contactId}/melhor-horario`,
        )
      ).data.melhor,
  });

  // A abordagem (roteiro) do lead: a escolhida na configuração, ou a da campanha dele.
  const campanhaDoLead = item?.campanhaId ? [item.campanhaId] : [];
  const abordagens = useAbordagensDasCampanhas(campanhaDoLead);
  // Registrar mexe na cadência do lead; a lista de hoje só se atualiza ao sair, para a fila
  // não mudar sob os pés de quem está trabalhando nela.
  useEffect(() => () => void qc.invalidateQueries({ queryKey: ["cadence-hoje"] }), [qc]);
  const passoDaCadencia = item ? passosDeCadencia?.get(item.leadId) : undefined;
  const atrasoDaCadencia = passoDaCadencia ? atrasoEmDias(passoDaCadencia.vence_em, hojeIso()) : 0;
  const abordagem = (() => {
    if (config.abordagemId === "nenhuma") return null;
    const lista = abordagens.data ?? [];
    if (config.abordagemId !== "auto")
      return lista.find((a) => a.id === config.abordagemId) ?? null;
    const meio = MEIO_DO_TIPO[config.tipo];
    return lista.find((a) => a.medium === meio) ?? lista[0] ?? null;
  })();

  const proximo = () => setIdx((i) => Math.min(itens.length - 1, i + 1));
  const anterior = () => setIdx((i) => Math.max(0, i - 1));

  async function registrar(r: Resultado, dataEscolhida: string | undefined, comentario: string) {
    if (!item || ocupado) return;
    setOcupado(true);
    try {
      const comPasso = Boolean(r.proximo);
      const dias = r.diasUteis ?? 0;
      const etapa = r.perde
        ? null
        : etapaDoResultado(
            r.etapa,
            etapasDe(item.funilId).map((e) => ({ id: e.id, nome: e.rotulo })),
          );
      const { etapaId } = await aplicarResultadoRapido({
        leadId: item.leadId,
        contactId: item.contactId,
        resultado: r.resultado?.trim() || r.rotulo,
        comentario,
        meio: r.meio ?? (config.tipo === "outro" ? "ligacao" : config.tipo),
        tag: r.tag,
        etapa: etapa ? { id: etapa.id, podeVoltar: r.podeVoltar } : undefined,
        abordagemId: passoDaCadencia?.abordagem?.id ?? abordagem?.id,
        proximo: comPasso
          ? { texto: t(r.proximo ?? ""), em: dataEscolhida ?? somarDiasUteis(hojeIso(), dias) }
          : undefined,
      });
      await qc.invalidateQueries({ queryKey: ["clientes"] });
      setRegistrado((m) => ({ ...m, [item.chave]: t(r.rotulo) }));
      if (etapaId) setSalvos((o) => ({ ...o, [item.chave]: { ...o[item.chave], etapaId } }));
      if (comPasso) {
        // A cadência marcou o próximo passo: já aparece no campo, para ajustar se preciso.
        const texto = t(r.proximo ?? "");
        setPasso(texto);
        setSalvos((o) => ({
          ...o,
          [item.chave]: {
            ...o[item.chave],
            proximaAcao: texto,
            proximaAcaoEm: dataEscolhida ?? somarDiasUteis(hojeIso(), dias),
          },
        }));
      }
      if (r.perde) aoPerder(item);
      else window.setTimeout(() => campoDoPasso.current?.focus(), 50);
    } catch (e) {
      showApiError(e);
    } finally {
      setOcupado(false);
    }
  }

  function iniciar(r: Resultado, data?: string) {
    if (r.agenda && !data) {
      setAgendando(r);
      return;
    }
    if (r.pedeData && !data) {
      setResultadoDoRetorno(r);
      setRetornoAberto(true);
      return;
    }
    // Quem atendeu: o que foi conversado é obrigatório. Não atendeu / caixa postal: sem comentário.
    if (r.exigeComentario) {
      setTextoDoResultado("");
      setPedindo({ r, data });
      return;
    }
    void registrar(r, data, "");
  }

  const iniciarRef = useRef(iniciar);
  useEffect(() => {
    iniciarRef.current = iniciar;
  });
  useEffect(() => {
    const aoTecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      const direcao = direcaoDoAtalho(e);
      if (direcao !== 0) {
        e.preventDefault();
        if (pedindo || agendando || confirmando !== null || ocupado) return;
        // Sair do campo grava o que foi digitado NESTE lead, antes de trocar para o outro.
        if (alvo?.closest("input, textarea")) alvo.blur();
        if (alvo === campoDoPasso.current && passo.trim() !== (item?.proximaAcao ?? "").trim())
          return;
        if (direcao === 1) proximo();
        else anterior();
        return;
      }
      if (
        alvo?.closest(
          "input, textarea, select, [contenteditable='true'], [role='dialog'] [role='dialog']",
        )
      )
        return;
      if (pedindo || agendando || confirmando !== null) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = e.key === "0" ? 10 : Number(e.key);
      if (n >= 1 && n <= resultadosAtivos.length) {
        e.preventDefault();
        iniciarRef.current(resultadosAtivos[n - 1]!);
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "n") {
        e.preventDefault();
        proximo();
      } else if (e.key === "ArrowLeft" || e.key.toLowerCase() === "p") {
        e.preventDefault();
        anterior();
      }
    };
    document.addEventListener("keydown", aoTecla);
    return () => document.removeEventListener("keydown", aoTecla);
  });

  /** Telefone e e-mail do cliente, no próprio lugar. */
  async function gravarContato(
    patch: { phone_number: string } | { email: string },
    naTela: Partial<LeadDaProspeccao>,
  ) {
    if (!item) return false;
    try {
      await apiClient.patch(`/api/v1/contacts/${item.contactId}`, patch);
      setSalvos((o) => ({ ...o, [item.chave]: { ...o[item.chave], ...naTela } }));
      await qc.invalidateQueries({ queryKey: ["clientes"] });
      void qc.invalidateQueries({ queryKey: ["contact", item.contactId] });
      return true;
    } catch (e) {
      showApiError(e);
      return false;
    }
  }

  async function salvarComentarios() {
    if (!item || comentarios.trim() === item.comentarios.trim()) return;
    try {
      await apiClient.patch(`/api/v1/vendas/${item.leadId}`, { notes: comentarios.trim() });
      setSalvos((o) => ({
        ...o,
        [item.chave]: { ...o[item.chave], comentarios: comentarios.trim() },
      }));
      await qc.invalidateQueries({ queryKey: ["clientes"] });
    } catch (e) {
      showApiError(e);
    }
  }

  if (!item) {
    return (
      <Dialog open onOpenChange={(a) => !a && aoFechar()}>
        <DialogContent className="max-w-md">
          <DialogTitle>{t("Modo prospecção")}</DialogTitle>
          <DialogDescription>{t("Nenhuma oportunidade aberta na lista atual.")}</DialogDescription>
        </DialogContent>
      </Dialog>
    );
  }

  const digitos = (item.telefone ?? "").replace(/\D/g, "");
  const botao =
    "h-11 rounded-xl border px-3 text-sm font-medium transition-colors hover:bg-secondary disabled:opacity-50 sm:h-10";
  const verde =
    "inline-flex h-12 min-w-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-40";
  const ultimo = idx >= itens.length - 1;
  const etapas = etapasDe(item.funilId);
  const etapaAtual = etapas.find((e) => e.id === (salvos[item.chave]?.etapaId ?? item.etapaId));
  const insta = item.instagram && /^https?:\/\//i.test(item.instagram) ? item.instagram : null;

  return (
    <>
      <Dialog open onOpenChange={(a) => !a && aoFechar()}>
        <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
          <p className="border-b px-4 py-3 pr-12 text-sm font-semibold sm:px-5">
            {t("Modo prospecção")} · {idx + 1} {t("de")} {itens.length}
          </p>
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-3 overflow-y-auto p-3 sm:gap-4 sm:p-5">
            <section className="grid gap-3 rounded-2xl border bg-card p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <DialogTitle className="text-lg font-semibold break-words">
                    {item.titulo}
                  </DialogTitle>
                  <DialogDescription className="text-sm break-words">
                    {item.funilNome} · {item.nome}
                  </DialogDescription>
                </div>
                {etapas.length > 0 ? (
                  <div className="grid w-full shrink-0 gap-1 sm:w-60 [&>button]:min-h-11 [&>button]:rounded-xl [&>button]:border [&>button]:px-3">
                    <span className="text-sm text-muted-foreground">{t("Status")}</span>
                    <SeletorDeOpcao
                      opcoes={etapas}
                      valorId={etapaAtual?.id}
                      podeEditar
                      rotulo={t("Status (etapa no funil)")}
                      aoEscolher={(id) => {
                        if (id === etapaAtual?.id) return;
                        setSalvos((o) => ({
                          ...o,
                          [item.chave]: { ...o[item.chave], etapaId: id },
                        }));
                        aoMoverEtapa(item, id);
                      }}
                    >
                      <Etiqueta ponto cor={etapaAtual?.cor ?? "gray"}>
                        {etapaAtual?.rotulo ?? "—"}
                      </Etiqueta>
                      <CaretDown size={14} aria-hidden className="ml-auto text-muted-foreground" />
                    </SeletorDeOpcao>
                  </div>
                ) : null}
              </div>

              <div key={item.chave} className="grid gap-2 sm:grid-cols-2">
                <div className="grid min-h-16 min-w-0 content-center rounded-xl border px-3 py-1.5">
                  <span className="text-sm text-muted-foreground">{t("Telefone")}</span>
                  <CampoInline
                    valor={item.telefone ? phoneForDisplay(item.telefone) : ""}
                    placeholder={t("Adicionar telefone")}
                    rotulo={t("Telefone")}
                    type="tel"
                    inputMode="tel"
                    classeDoTexto="text-base font-semibold tabular-nums"
                    aoSalvar={(novo) => {
                      const fone = telefoneE164(novo);
                      return fone
                        ? gravarContato({ phone_number: fone }, { telefone: fone })
                        : false;
                    }}
                  />
                </div>
                <div className="grid min-h-16 min-w-0 content-center rounded-xl border px-3 py-1.5">
                  <span className="text-sm text-muted-foreground">{t("E-mail")}</span>
                  <CampoInline
                    valor={item.email ?? ""}
                    placeholder={t("Adicionar e-mail")}
                    rotulo={t("E-mail")}
                    type="email"
                    inputMode="email"
                    classeDoTexto="text-base break-all"
                    aoSalvar={(novo) =>
                      novo ? gravarContato({ email: novo }, { email: novo }) : false
                    }
                  />
                </div>
              </div>

              <ComentarioRapido
                valor={comentarios}
                aoMudar={setComentarios}
                aoSair={() => void salvarComentarios()}
              />

              <div className="flex flex-wrap items-center gap-2">
                {p.ligar && item.telefone ? (
                  <a
                    href={`tel:${item.telefone}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground sm:h-10"
                  >
                    <Phone size={16} aria-hidden />
                    {t("Ligar")}
                  </a>
                ) : null}
                {p.whatsapp && digitos ? (
                  <BotaoWhatsApp
                    telefone={item.telefone}
                    dados={{
                      nome: item.nome,
                      produto: item.produto,
                      campanha: item.campanha,
                      responsavel: item.responsavel,
                    }}
                    className="mx-0"
                  />
                ) : null}
                {p.instagram && insta ? (
                  <a
                    href={insta}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(botao, "inline-flex items-center gap-1.5")}
                  >
                    <InstagramLogo size={14} aria-hidden />
                    Instagram
                  </a>
                ) : null}
                {p.inbox && temInbox && item.conversaId ? (
                  <Link
                    href={`/app/inbox?id=${item.conversaId}`}
                    className={botao + " inline-flex items-center"}
                  >
                    {t("Abrir no Inbox")}
                  </Link>
                ) : null}
                {p.ficha && !fichaUnica ? (
                  <Link
                    href={`/app/contacts/${item.contactId}`}
                    className={botao + " inline-flex items-center"}
                  >
                    {t("Ficha do lead")}
                  </Link>
                ) : null}
                <button type="button" onClick={() => aoAbrirOportunidade(item)} className={botao}>
                  {fichaUnica ? t("Abrir ficha") : t("Abrir oportunidade")}
                </button>
              </div>
              {p.tentativas || (p.melhorHorario && melhor.data) ? (
                <p className="text-sm text-muted-foreground">
                  {p.tentativas
                    ? item.tentativas === 0
                      ? t("Nenhuma tentativa de ligação ainda.")
                      : `${item.tentativas} ${item.tentativas === 1 ? t("tentativa") : t("tentativas")}`
                    : ""}
                  {p.melhorHorario && melhor.data
                    ? ` · ${t("melhor horário para ligar:")} ${melhor.data.faixa} (${melhor.data.base} ${t("sinais")})`
                    : ""}
                </p>
              ) : null}
            </section>

            {passoDaCadencia ? (
              <section className="grid gap-1 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
                <p className="font-semibold">
                  {t("Cadência")} · {t("passo")} {passoDaCadencia.passo} {t("de")}{" "}
                  {passoDaCadencia.total}
                  {" · "}
                  {rotuloDoMeio(t, passoDaCadencia.medium)}
                  {atrasoDaCadencia > 0 ? (
                    <span className="ml-2 font-normal text-error-fg">
                      {atrasoDaCadencia}{" "}
                      {atrasoDaCadencia === 1 ? t("dia de atraso") : t("dias de atraso")}
                    </span>
                  ) : null}
                </p>
                {passoDaCadencia.nota ? (
                  <p className="text-muted-foreground">{passoDaCadencia.nota}</p>
                ) : null}
                {passoDaCadencia.abordagem ? (
                  <details>
                    <summary className="cursor-pointer font-medium">
                      {t("Abordagem do passo")}: {passoDaCadencia.abordagem.name}
                    </summary>
                    <div className="mt-2 grid gap-2">
                      {passoDaCadencia.abordagem.hook ? (
                        <p>
                          <strong>{t("Gancho:")}</strong> {passoDaCadencia.abordagem.hook}
                        </p>
                      ) : null}
                      {passoDaCadencia.abordagem.script ? (
                        <p className="whitespace-pre-wrap">
                          {aplicarVariaveis(passoDaCadencia.abordagem.script, {
                            nome: item.nome,
                            produto: item.produto,
                            campanha: item.campanha,
                            responsavel: item.responsavel,
                          })}
                        </p>
                      ) : null}
                    </div>
                  </details>
                ) : null}
              </section>
            ) : null}

            {abordagem ? (
              <details className="rounded-2xl border bg-card px-4 py-2">
                <summary className="cursor-pointer text-sm font-semibold">
                  {t("Abordagem")}: {abordagem.name}
                </summary>
                <div className="mt-2 grid gap-2 pb-2 text-sm">
                  {abordagem.hook ? (
                    <p>
                      <strong>{t("Gancho:")}</strong> {abordagem.hook}
                    </p>
                  ) : null}
                  {abordagem.script ? (
                    <p className="whitespace-pre-wrap">
                      {aplicarVariaveis(abordagem.script, {
                        nome: item.nome,
                        produto: item.produto,
                        campanha: item.campanha,
                        responsavel: item.responsavel,
                      })}
                    </p>
                  ) : null}
                  {abordagem.follow_up ? (
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      <strong>{t("Follow-up:")}</strong> {abordagem.follow_up}
                    </p>
                  ) : null}
                </div>
              </details>
            ) : null}

            <section className="grid gap-2 rounded-2xl border bg-card p-3 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t("Resultado")}
                </p>
                {registrado[item.chave] ? (
                  <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-300">
                    {t("Registrado")}: {registrado[item.chave]}
                    {item.proximaAcao ? "" : ` — ${t("defina a próxima ação abaixo")}`}
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                {resultadosAtivos.map((r, i) => (
                  <button
                    key={r.id}
                    type="button"
                    disabled={ocupado}
                    title={r.tag ? `${t("Soma a tag")} ${r.tag}` : undefined}
                    onClick={() => iniciar(r)}
                    className={cn(
                      botao,
                      "inline-flex items-center max-sm:h-auto max-sm:min-h-11 max-sm:py-1.5 max-sm:text-left",
                      r.perde && "text-error-fg",
                      r.agenda && "border-primary bg-primary/10 text-primary hover:bg-primary/20",
                    )}
                  >
                    <kbd className="mr-1.5 rounded-md border px-1 text-[10px] text-muted-foreground">
                      {i === 9 ? 0 : i + 1}
                    </kbd>
                    {r.agenda ? <CalendarPlus size={16} aria-hidden className="mr-1.5" /> : null}
                    {t(r.rotulo)}
                  </button>
                ))}
              </div>
              {retornoAberto ? (
                <div className="flex flex-wrap items-end gap-2 rounded-xl bg-secondary/50 p-3">
                  <div className="grid gap-1">
                    <span className="text-xs text-muted-foreground">
                      {t("Retornar a ligação em")}
                    </span>
                    <CampoDeData
                      valor={dataDoRetorno}
                      aoMudar={setDataDoRetorno}
                      rotulo={t("Data do retorno")}
                      limpavel={false}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={ocupado || !dataDoRetorno}
                    onClick={() => {
                      const r = resultadoDoRetorno;
                      setRetornoAberto(false);
                      if (r) iniciar(r, dataDoRetorno);
                    }}
                    className="h-9 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {t("Continuar")}
                  </button>
                </div>
              ) : null}
            </section>

            {p.proximaAcao ? (
              <section className="grid gap-3 rounded-2xl border bg-card p-3 sm:p-4">
                <label className="grid gap-1">
                  <span className="text-xs text-muted-foreground">{t("Próxima ação")}</span>
                  <input
                    ref={campoDoPasso}
                    value={passo}
                    maxLength={300}
                    onChange={(e) => setPasso(e.target.value)}
                    onBlur={() => {
                      if (passo.trim() !== item.proximaAcao.trim()) setConfirmando(passo.trim());
                    }}
                    placeholder={t("Ex.: Ligar na terça com a proposta")}
                    className="h-11 w-full rounded-xl border bg-card px-3 text-base outline-hidden focus:border-primary/60 sm:text-sm"
                  />
                  <span className="text-xs text-muted-foreground">
                    {item.proximaAcaoEm
                      ? `${t("Para")} ${item.proximaAcaoEm.split("-").reverse().join("/")}`
                      : t("Sem data marcada.")}
                  </span>
                </label>
              </section>
            ) : null}
          </div>

          <div
            data-testid="barra-da-prospeccao"
            className="grid shrink-0 grid-cols-2 gap-2 border-t bg-card p-3 sm:gap-3 sm:px-5"
          >
            <button
              type="button"
              onClick={anterior}
              disabled={idx === 0}
              title={ATALHO_ANTERIOR}
              aria-keyshortcuts={ATALHO_ANTERIOR}
              className={verde}
            >
              <ArrowLeft size={18} weight="bold" aria-hidden />
              {t("Voltar")}
            </button>
            <button
              type="button"
              onClick={ultimo ? aoFechar : proximo}
              title={ultimo ? undefined : ATALHO_PROXIMO}
              aria-keyshortcuts={ATALHO_PROXIMO}
              className={verde}
            >
              {ultimo ? t("Concluir") : t("Avançar")}
              {ultimo ? (
                <Check size={18} weight="bold" aria-hidden />
              ) : (
                <ArrowRight size={18} weight="bold" aria-hidden />
              )}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {agendando ? (
        <AgendarNaProspeccao
          contactId={item.contactId}
          leadId={item.leadId}
          conversationId={item.conversaId}
          aoFechar={() => setAgendando(null)}
          aoMarcar={(dia) => {
            const r = agendando;
            setAgendando(null);
            void registrar(r, dia, "");
          }}
        />
      ) : null}

      {pedindo ? (
        <Dialog open onOpenChange={(a) => !a && setPedindo(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{t("O que foi conversado?")}</DialogTitle>
              <DialogDescription>
                {t(pedindo.r.rotulo)} —{" "}
                {t("registre o que foi alinhado com o lead. É obrigatório.")}
              </DialogDescription>
            </DialogHeader>
            <textarea
              autoFocus
              rows={5}
              value={textoDoResultado}
              onChange={(e) => setTextoDoResultado(e.target.value)}
              onKeyDown={(e) => {
                if (
                  (e.ctrlKey || e.metaKey) &&
                  e.key === "Enter" &&
                  textoDoResultado.trim().length >= 5
                ) {
                  const { r, data } = pedindo;
                  setPedindo(null);
                  void registrar(r, data, textoDoResultado.trim());
                }
              }}
              placeholder={t("Impressões, objeções, o que ficou combinado…")}
              className="w-full rounded-xl border bg-card px-3 py-2 text-sm outline-hidden focus:border-primary/60"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{t("Ctrl+Enter registra")}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setPedindo(null)} className={botao}>
                  {t("Cancelar")}
                </button>
                <button
                  type="button"
                  disabled={textoDoResultado.trim().length < 5}
                  onClick={() => {
                    const { r, data } = pedindo;
                    setPedindo(null);
                    void registrar(r, data, textoDoResultado.trim());
                  }}
                  className="h-9 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {t("Registrar")}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}

      {confirmando !== null ? (
        <ConfirmarDataDaProximaAcao
          texto={confirmando}
          dataAtual={item.proximaAcaoEm}
          aoCancelar={() => {
            setConfirmando(null);
            setPasso(item.proximaAcao);
          }}
          aoConfirmar={async (data) => {
            const texto = confirmando;
            setConfirmando(null);
            try {
              await apiClient.put(`/api/v1/leads/${item.leadId}/proxima-acao`, {
                proxima_acao: texto,
                proxima_acao_em: data,
              });
              setSalvos((o) => ({
                ...o,
                [item.chave]: { ...o[item.chave], proximaAcao: texto, proximaAcaoEm: data },
              }));
              await qc.invalidateQueries({ queryKey: ["clientes"] });
            } catch (e) {
              showApiError(e);
            }
          }}
        />
      ) : null}
    </>
  );
}
