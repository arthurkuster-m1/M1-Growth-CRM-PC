"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import { toast } from "sonner";

import { EditorDaSemana } from "@/components/agenda/essencial/EditorDaSemana";
import {
  CAMPO,
  CARTAO,
  useAtualizarAgenda,
  type Profissional,
  type Servico,
} from "@/components/agenda/essencial/dados";
import { Estado, Pilula, Rotulo, Topo } from "@/components/agenda/essencial/Partes";
import { CAIXA } from "@/components/agenda/essencial/Profissionais";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { Switch } from "@/components/ui/switch";
import { useCampanhasDeDemanda } from "@/hooks/marketing/useCampanhasDeDemanda";
import { salvarTelaDoTipo, type TelaDoTipo } from "@/hooks/vendas/useRoteiros";
import { resumoDaJornada } from "@/lib/agenda/editor-de-jornada";
import {
  eventoJaPassou,
  resumoDoEvento,
  vagasDoEvento,
  type PeriodoDoEvento,
} from "@/lib/agenda/evento-do-tipo";
import { LOCAIS_DE_ATENDIMENTO, rotuloDoLocal } from "@/lib/agenda/locais";
import { diaComErro, horariosDaSemana, semanaParaEditar } from "@/lib/agenda/semana-de-trabalho";
import type { SituacaoDoTipo } from "@/lib/agenda/situacao-da-agenda";
import { CATEGORIAS_DE_AGENDAMENTO, ROTULO_DA_CATEGORIA } from "@/lib/agenda/tipos";
import { apiClient } from "@/lib/api/client";
import { hojeNoFuso } from "@/lib/motor/datas-do-campo";
import { CaretDown, PencilSimple, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { nomeDe, useConfiguracaoDaAgenda } from "./dados";
import { EditorDoEvento, eventoValido } from "./EditorDoEvento";
import { avisoForaDaFaixa, camposDosLembretes, Lembretes, lembretesParaEditar } from "./Lembretes";
import { TelaDoAtendimento } from "./TelaDoAtendimento";

const DURACOES = [15, 30, 45, 60, 90];
const ANTECEDENCIAS = [
  { id: "0", rotulo: "Pode marcar em cima da hora" },
  { id: "60", rotulo: "1 hora antes" },
  { id: "120", rotulo: "2 horas antes" },
  { id: "240", rotulo: "4 horas antes" },
  { id: "1440", rotulo: "1 dia antes" },
  { id: "2880", rotulo: "2 dias antes" },
];

/** O que falta, com o verbo do conserto. `pronto` não mostra nada: o normal não precisa de aviso. */
export const O_QUE_FALTA: Record<Exclude<SituacaoDoTipo, "pronto">, string> = {
  "sem-atendente": "Escolha quem atende: sem isso não aparece horário.",
  "sem-horario": "Quem atende ainda não tem dias e horários.",
  "sem-cruzamento": "Os horários deste tipo não batem com os de quem atende.",
};

export const resumoDosHorarios = ({ horarios, evento }: Pick<Servico, "horarios" | "evento">) =>
  evento
    ? `Evento: ${resumoDoEvento(evento)}`
    : horarios
      ? resumoDaJornada(horariosDaSemana(semanaParaEditar(horarios)), (x) => x).join(" · ")
      : "Todo o horário de quem atende";

/** O que dá para marcar: criar, editar, ligar, desligar e excluir. */
export function TiposDeAgendamento({ noGuia = false }: { noGuia?: boolean }) {
  const c = useConfiguracaoDaAgenda();
  const atualizar = useAtualizarAgenda();
  const { campanhas } = useCampanhasDeDemanda();
  const hoje = hojeNoFuso(new Date(), c.equipe[0]?.fuso ?? "America/Sao_Paulo");
  const [aberto, setAberto] = React.useState<Servico | "novo" | null>(null);
  const [excluindo, setExcluindo] = React.useState<Servico | null>(null);

  const ligar = useMutation({
    mutationFn: ({ id, liga }: { id: string; liga: boolean }) =>
      liga
        ? apiClient.post("/api/v1/agenda/tipos/reativar", { id })
        : apiClient.delete("/api/v1/agenda/tipos", { id }),
    onSuccess: (_r, { liga }) =>
      toast.success(liga ? "Tipo ativado." : "Tipo desativado. O que já está marcado continua."),
    onError: showApiError,
    onSettled: atualizar,
  });

  return (
    <div className="grid gap-3" data-testid="configurar-tipos">
      <Topo
        texto={noGuia ? undefined : "O que dá para marcar: reunião, consulta, visita…"}
        botao="Novo tipo"
        aoClicar={() => setAberto("novo")}
      />
      <Estado
        carregando={c.carregando}
        erro={c.erro}
        aoTentar={c.tentarDeNovo}
        vazio={c.tipos.length === 0 ? "Nenhum tipo de agendamento ainda. Crie o primeiro." : null}
      >
        <ul className="grid gap-3 sm:grid-cols-2" data-testid="lista-de-tipos">
          {c.tipos.map((tipo) => {
            const situacao = c.situacao(tipo);
            const quem = c.quemAtende(tipo).map(nomeDe).join(", ");
            return (
              <li
                key={tipo.id}
                data-testid={`tipo-${tipo.id}`}
                className={cn(CARTAO, "flex flex-col gap-3")}
              >
                <div className="flex items-start gap-3">
                  <div className={cn("min-w-0 flex-1", !tipo.is_active && "opacity-60")}>
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 truncate text-base font-semibold">{tipo.name}</span>
                      {tipo.is_active ? null : (
                        <Badge variant="neutral" className="rounded-full">
                          Desativado
                        </Badge>
                      )}
                      {tipo.evento && eventoJaPassou(tipo.evento, hoje) ? (
                        <Badge variant="neutral" className="rounded-full">
                          Já aconteceu
                        </Badge>
                      ) : null}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {tipo.duration_minutes} min · {rotuloDoLocal(tipo.location_kind)}
                    </p>
                    {quem ? <p className="text-sm text-muted-foreground">Com {quem}</p> : null}
                    <p className="text-sm text-muted-foreground">{resumoDosHorarios(tipo)}</p>
                    {campanhas
                      .filter((x) => x.id === tipo.demand_campaign_id)
                      .map((x) => (
                        <p key={x.id} className="text-sm text-muted-foreground">
                          Conta na campanha {x.name}
                        </p>
                      ))}
                  </div>
                  <Switch
                    aria-label={`${tipo.name}: ${tipo.is_active ? "desativar" : "ativar"}`}
                    data-testid={`ligar-${tipo.id}`}
                    checked={tipo.is_active}
                    disabled={ligar.isPending}
                    onCheckedChange={(liga) => ligar.mutate({ id: tipo.id, liga })}
                  />
                </div>
                {tipo.is_active && situacao !== "pronto" ? (
                  <p
                    data-testid={`falta-${tipo.id}`}
                    className="rounded-xl bg-warning-bg px-3 py-2 text-sm"
                  >
                    {O_QUE_FALTA[situacao]}
                  </p>
                ) : null}
                <div className="mt-auto flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 flex-1 gap-2 rounded-full"
                    data-testid={`editar-${tipo.id}`}
                    onClick={() => setAberto(tipo)}
                  >
                    <PencilSimple size={16} aria-hidden />
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 gap-2 rounded-full text-error-fg hover:text-error-fg"
                    data-testid={`excluir-${tipo.id}`}
                    onClick={() => setExcluindo(tipo)}
                  >
                    <Trash size={16} aria-hidden />
                    Excluir
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Estado>
      {aberto && !c.carregando && !c.erro ? (
        <FormularioDoTipo
          key={aberto === "novo" ? "novo" : aberto.id}
          tipo={aberto === "novo" ? null : aberto}
          equipe={c.equipe}
          hoje={hoje}
          campanhas={campanhas.map((x) => ({ id: x.id, rotulo: x.name }))}
          atendentes={c.atendentes}
          quemAntes={aberto === "novo" ? [] : c.quemAtende(aberto).map((p) => p.user_id)}
          prioridadeDe={(userId) =>
            aberto === "novo"
              ? undefined
              : c.matriz?.matriz.find((l) => l.event_type_id === aberto.id && l.user_id === userId)
                  ?.priority
          }
          aoFechar={() => setAberto(null)}
        />
      ) : null}
      {excluindo ? (
        <ExcluirTipo
          tipo={excluindo}
          aoFechar={() => setExcluindo(null)}
          aoDesativar={() => {
            ligar.mutate({ id: excluindo.id, liga: false });
            setExcluindo(null);
          }}
        />
      ) : null}
    </div>
  );
}

function ExcluirTipo({
  tipo,
  aoFechar,
  aoDesativar,
}: {
  tipo: Servico;
  aoFechar: () => void;
  aoDesativar: () => void;
}) {
  const atualizar = useAtualizarAgenda();
  const excluir = useMutation({
    mutationFn: () => apiClient.post("/api/v1/agenda/tipos/excluir", { id: tipo.id }),
    onSuccess: () => {
      toast.success("Tipo excluído.");
      aoFechar();
    },
    onError: showApiError,
    onSettled: atualizar,
  });
  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className={cn(CAIXA, "max-w-md")}>
        <DialogTitle>Excluir “{tipo.name}”?</DialogTitle>
        <DialogDescription className="text-sm">
          Não dá para desfazer. O que já está marcado continua na agenda e no histórico.
          {tipo.is_active ? " Se for só uma pausa, desative." : ""}
        </DialogDescription>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
            Cancelar
          </Button>
          {tipo.is_active ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full"
              onClick={aoDesativar}
            >
              Só desativar
            </Button>
          ) : null}
          <Button
            type="button"
            variant="destructive"
            className="h-11 rounded-full"
            data-testid="confirmar-exclusao"
            disabled={excluir.isPending}
            onClick={() => excluir.mutate()}
          >
            {excluir.isPending ? "Excluindo…" : "Excluir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** No evento, quem vai atender pode ser alguém de fora: entra só pelo nome, sem login. */
function NovoAtendente({ aoCriar }: { aoCriar: (id: string) => void }) {
  const atualizar = useAtualizarAgenda();
  const [nome, setNome] = React.useState("");
  const criar = useMutation({
    mutationFn: () =>
      apiClient.post<{ data: { user_id: string } }>("/api/v1/agenda/profissionais", {
        nome: nome.trim(),
      }),
    onSuccess: (r) => {
      setNome("");
      aoCriar(r.data.user_id);
    },
    onError: showApiError,
    onSettled: atualizar,
  });
  const criarAgora = () => {
    if (nome.trim().length >= 2 && !criar.isPending) criar.mutate();
  };
  return (
    <div className="flex gap-2">
      <input
        aria-label="Nome de outro atendente"
        className={CAMPO}
        value={nome}
        maxLength={80}
        placeholder="Outra pessoa: escreva o nome"
        onChange={(e) => setNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          criarAgora();
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="min-h-11 shrink-0 rounded-full"
        disabled={nome.trim().length < 2 || criar.isPending}
        onClick={criarAgora}
      >
        {criar.isPending ? "Adicionando…" : "Adicionar"}
      </Button>
    </div>
  );
}

function FormularioDoTipo({
  tipo,
  equipe,
  atendentes,
  quemAntes,
  prioridadeDe,
  hoje,
  campanhas,
  aoFechar,
}: {
  tipo: Servico | null;
  equipe: Profissional[];
  atendentes: Profissional[];
  quemAntes: string[];
  prioridadeDe: (userId: string) => number | undefined;
  /** AAAA-MM-DD, no relógio da empresa. */
  hoje: string;
  campanhas: Array<{ id: string; rotulo: string }>;
  aoFechar: () => void;
}) {
  const atualizar = useAtualizarAgenda();
  const [ehEvento, setEhEvento] = React.useState(Boolean(tipo?.evento));
  const [evento, setEvento] = React.useState<PeriodoDoEvento[]>(tipo?.evento ?? []);
  const campanhaAntes = tipo?.demand_campaign_id ?? "";
  const [campanha, setCampanha] = React.useState(campanhaAntes);
  // No evento vale o horário dele, então qualquer pessoa da equipe pode atender.
  const comHorario = equipe.filter((p) => atendentes.includes(p) || quemAntes.includes(p.user_id));
  const opcoes = ehEvento ? equipe : comHorario;
  const [idCriado, setIdCriado] = React.useState<string | null>(tipo?.id ?? null);
  const [nome, setNome] = React.useState(tipo?.name ?? "");
  const [duracao, setDuracao] = React.useState(String(tipo?.duration_minutes ?? 30));
  // Com uma pessoa só, é ela; com várias, quem cadastra escolhe.
  const [quem, setQuem] = React.useState<string[]>(
    tipo ? quemAntes : comHorario.length === 1 ? [comHorario[0]!.user_id] : [],
  );
  const [proprio, setProprio] = React.useState(Boolean(tipo?.horarios));
  const [semana, setSemana] = React.useState(() =>
    semanaParaEditar(
      tipo?.horarios ?? [1, 2, 3, 4, 5].map((dow) => ({ dow, start: "09:00", end: "18:00" })),
    ),
  );
  const [local, setLocal] = React.useState(tipo?.location_kind ?? "google_meet");
  const [detalhe, setDetalhe] = React.useState(tipo?.location_details ?? "");
  /** `null` = ninguém mexeu na tela do atendimento: nada dela é gravado. */
  const [tela, setTela] = React.useState<TelaDoTipo | null>(null);
  const [mais, setMais] = React.useState(false);
  const [categoria, setCategoria] = React.useState(tipo?.category ?? "reuniao");
  const [antecedencia, setAntecedencia] = React.useState(
    String(tipo?.minimum_notice_minutes ?? 120),
  );
  const [lembretes, setLembretes] = React.useState(() =>
    lembretesParaEditar(
      tipo ?? {
        reminder_enabled: false,
        reminder_minutes_before: 1440,
        reminder_extra_offsets_minutes: null,
        reminder_body: null,
        reminder_bodies: null,
      },
    ),
  );

  const minutos = Number(duracao);
  const horarios = horariosDaSemana(semana);
  const pronto =
    nome.trim().length >= 2 &&
    Number.isInteger(minutos) &&
    minutos >= 5 &&
    minutos <= 1440 &&
    (ehEvento
      ? eventoValido(evento)
      : !(proprio && (horarios.length === 0 || diaComErro(semana) !== null))) &&
    !avisoForaDaFaixa(lembretes);

  const salvar = useMutation({
    mutationFn: async () => {
      const campos = {
        name: nome.trim(),
        category: categoria,
        duration_minutes: minutos,
        location_kind: local,
        location_details: detalhe.trim() || null,
        minimum_notice_minutes: Number(antecedencia),
        horarios: proprio && !ehEvento ? horarios : null,
        evento: ehEvento ? evento : null,
      };
      let id = idCriado;
      if (!id) {
        const r = await apiClient.post<{ data: { id: string } }>("/api/v1/agenda/tipos", campos);
        id = r.data.id;
        // Se o passo seguinte falhar, salvar de novo corrige este tipo em vez de criar outro.
        setIdCriado(id);
      }
      if (idCriado || lembretes.ligado)
        await apiClient.patch("/api/v1/agenda/tipos", {
          id,
          ...campos,
          ...camposDosLembretes(lembretes),
        });
      await apiClient.put("/api/v1/agenda/atendentes-do-tipo", {
        event_type_id: id,
        atendentes: quem.map((user_id) => {
          const priority = prioridadeDe(user_id);
          return priority === undefined ? { user_id } : { user_id, priority };
        }),
      });
      if (tela) await salvarTelaDoTipo(id, tela);
      // Por último e sozinha: se o banco ainda não souber ligar campanha, o resto já está salvo.
      if (campanha !== campanhaAntes)
        await apiClient.patch("/api/v1/agenda/tipos", {
          id,
          demand_campaign_id: campanha || null,
        });
    },
    onSuccess: () => {
      toast.success(tipo ? "Tipo salvo." : "Tipo criado.");
      aoFechar();
    },
    onError: showApiError,
    onSettled: atualizar,
  });

  const opcoesDeAntecedencia = ANTECEDENCIAS.some((a) => a.id === antecedencia)
    ? ANTECEDENCIAS
    : [...ANTECEDENCIAS, { id: antecedencia, rotulo: `${antecedencia} minutos antes` }];

  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent className={CAIXA}>
        <DialogTitle>{tipo ? "Editar tipo" : "Novo tipo de agendamento"}</DialogTitle>
        <DialogDescription className="sr-only">
          Nome, duração, quem atende, em quais horários e o que aparece no atendimento.
        </DialogDescription>
        <form
          data-testid="form-do-tipo"
          className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (pronto && !salvar.isPending) salvar.mutate();
          }}
        >
          <Rotulo titulo="Nome">
            <input
              aria-label="Nome do tipo"
              data-testid="nome-do-tipo"
              className={CAMPO}
              value={nome}
              maxLength={80}
              placeholder="Ex.: Reunião de diagnóstico"
              onChange={(e) => setNome(e.target.value)}
            />
          </Rotulo>
          <Rotulo titulo="Quando acontece">
            <div className="flex flex-wrap gap-2">
              <Pilula ligada={!ehEvento} aoClicar={() => setEhEvento(false)}>
                Toda semana
              </Pilula>
              <Pilula ligada={ehEvento} aoClicar={() => setEhEvento(true)}>
                Evento, só em alguns dias
              </Pilula>
            </div>
            {ehEvento ? (
              <div className="mt-2">
                <EditorDoEvento evento={evento} aoMudar={setEvento} hoje={hoje} />
              </div>
            ) : null}
          </Rotulo>
          <Rotulo titulo={ehEvento ? "Quanto tempo leva cada atendimento" : "Quanto tempo leva"}>
            <div className="flex flex-wrap items-center gap-2">
              {DURACOES.map((d) => (
                <Pilula key={d} ligada={minutos === d} aoClicar={() => setDuracao(String(d))}>
                  {d} min
                </Pilula>
              ))}
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                ou
                <input
                  aria-label="Duração em minutos"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={1440}
                  className={cn(CAMPO, "w-20")}
                  value={duracao}
                  onChange={(e) => setDuracao(e.target.value)}
                />
                min
              </label>
            </div>
          </Rotulo>
          <Rotulo titulo={ehEvento ? "Quem atende no evento" : "Quem atende"}>
            {opcoes.length === 0 && ehEvento ? null : opcoes.length === 0 ? (
              <span className="rounded-xl bg-warning-bg px-3 py-2 text-sm">
                Nenhum atendente ainda. Adicione em Atendentes e volte aqui.
              </span>
            ) : (
              <div className="flex flex-wrap gap-2">
                {opcoes.map((p) => (
                  <Pilula
                    key={p.user_id}
                    ligada={quem.includes(p.user_id)}
                    aoClicar={() =>
                      setQuem((q) =>
                        q.includes(p.user_id)
                          ? q.filter((x) => x !== p.user_id)
                          : [...q, p.user_id],
                      )
                    }
                  >
                    {nomeDe(p)}
                  </Pilula>
                ))}
              </div>
            )}
            {ehEvento ? (
              <>
                <NovoAtendente aoCriar={(id) => setQuem((q) => [...q, id])} />
                <p
                  data-testid="vagas-do-evento"
                  className="rounded-xl bg-secondary/50 px-3 py-2 text-sm"
                >
                  {quem.length === 0
                    ? "Escolha quem vai atender: cada pessoa atende uma por vez."
                    : `${quem.length === 1 ? "1 atendente" : `${quem.length} atendentes`}: até ${quem.length} ${quem.length === 1 ? "pessoa" : "pessoas"} por horário, ${vagasDoEvento(evento, minutos, quem.length)} vagas no evento.`}
                </p>
              </>
            ) : null}
          </Rotulo>
          {ehEvento ? null : (
            <Rotulo titulo="Em quais horários">
              <div className="flex flex-wrap gap-2">
                <Pilula ligada={!proprio} aoClicar={() => setProprio(false)}>
                  Todo o horário de quem atende
                </Pilula>
                <Pilula ligada={proprio} aoClicar={() => setProprio(true)}>
                  Só em alguns horários
                </Pilula>
              </div>
              {proprio ? (
                <div className="mt-2 grid gap-2">
                  <EditorDaSemana
                    semana={semana}
                    aoMudar={setSemana}
                    verbo="Oferece"
                    diaDesligado="Não oferece"
                  />
                  {horarios.length === 0 ? (
                    <p role="alert" className="text-sm text-error-fg">
                      Ligue pelo menos um dia.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </Rotulo>
          )}
          {campanhas.length > 0 ? (
            <Rotulo titulo="Campanha (opcional)">
              <SeletorEmPopup
                rotulo="Campanha"
                className="min-h-11 text-base"
                valor={campanha}
                rotuloVazio="Nenhuma campanha"
                opcoes={campanhas}
                aoEscolher={setCampanha}
              />
              <span className="text-sm text-muted-foreground">
                {campanha
                  ? "Tudo que for marcado neste tipo conta nesta campanha."
                  : "Escolha para contar na campanha tudo que for marcado neste tipo."}
              </span>
            </Rotulo>
          ) : null}
          <Rotulo titulo="Onde acontece">
            <SeletorEmPopup
              rotulo="Onde acontece"
              className="min-h-11 text-base"
              valor={local}
              opcoes={LOCAIS_DE_ATENDIMENTO.map((l) => ({ id: l.valor, rotulo: l.rotulo }))}
              aoEscolher={setLocal}
            />
            {local === "google_meet" ? (
              <span className="text-sm text-muted-foreground">
                O link é criado sozinho quando quem atende tem o Google conectado.
              </span>
            ) : local === "in_person" || local === "video_link" ? (
              <input
                aria-label={local === "in_person" ? "Endereço" : "Link do vídeo"}
                className={CAMPO}
                value={detalhe}
                maxLength={300}
                placeholder={local === "in_person" ? "Endereço (opcional)" : "Link (opcional)"}
                onChange={(e) => setDetalhe(e.target.value)}
              />
            ) : null}
          </Rotulo>
          <TelaDoAtendimento tipoId={idCriado} nome={nome} valor={tela} aoMudar={setTela} />
          <div className="rounded-2xl border border-border">
            <button
              type="button"
              aria-expanded={mais}
              className="flex min-h-12 w-full items-center gap-2 rounded-2xl px-4 text-left text-sm font-semibold hover:bg-secondary/50"
              onClick={() => setMais((m) => !m)}
            >
              <span className="flex-1">Lembrete e outras opções</span>
              <CaretDown
                size={16}
                aria-hidden
                className={cn("transition-transform", mais && "rotate-180")}
              />
            </button>
            {mais ? (
              <div className="grid gap-5 border-t border-border p-4">
                <Lembretes valor={lembretes} aoMudar={setLembretes} />
                <Rotulo titulo="Com quanta antecedência dá para marcar">
                  <SeletorEmPopup
                    rotulo="Antecedência mínima"
                    className="min-h-11 text-base"
                    valor={antecedencia}
                    opcoes={opcoesDeAntecedencia}
                    aoEscolher={setAntecedencia}
                  />
                </Rotulo>
                <Rotulo titulo="Categoria">
                  <SeletorEmPopup
                    rotulo="Categoria"
                    className="min-h-11 text-base"
                    valor={categoria}
                    opcoes={CATEGORIAS_DE_AGENDAMENTO.map((v) => ({
                      id: v,
                      rotulo: ROTULO_DA_CATEGORIA[v],
                    }))}
                    aoEscolher={setCategoria}
                  />
                </Rotulo>
              </div>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={aoFechar}>
              Cancelar
            </Button>
            <Button
              type="submit"
              className="h-11 rounded-full px-6"
              data-testid="salvar-tipo"
              disabled={!pronto || salvar.isPending}
            >
              {salvar.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
