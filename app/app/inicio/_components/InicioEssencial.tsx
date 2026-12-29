"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { TarefasMotorClient } from "@/app/app/tarefas/_components/TarefasMotorClient";
import { useAcoesDoCompromisso } from "@/components/agenda/AcoesDoCompromisso";
import { Tag } from "@/components/agenda/CamposDoCompromisso";
import { PaginaDoCompromisso, statusDoCompromisso } from "@/components/agenda/PaginaDoCompromisso";
import type { Agendamento } from "@/components/agenda/tipos";
import { telefoneNaTela } from "@/components/crm-simples/pecas";
import { Button } from "@/components/ui/button";
import { useAgendamentos } from "@/hooks/agenda/useAgendamentos";
import { usePessoasDaAgenda } from "@/hooks/agenda/usePessoasDaAgenda";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { useClientesSimples } from "@/hooks/crm/useClientesSimples";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useTarefasDoMotor } from "@/hooks/tarefas/useTarefasDoMotor";
import { abrirNovoCompromisso } from "@/lib/agenda/abrir-novo";
import { roleAtLeast } from "@/lib/auth/types";
import { haQuantoTempo, type ClienteSimples } from "@/lib/crm/clientes-simples";
import {
  chaveDoDia,
  inicioDoDia,
  partesNoFuso,
  saudacaoDaHora,
  somarDias,
} from "@/lib/inicio/datas";
import {
  acaoDoMomento,
  agendaDoEssencial,
  clientesSemVoltar,
  DIAS_DE_CONTATO_NOVO,
  DIAS_SEM_DESFECHO,
  faltaAtender,
  mensagemDeBoasVindas,
  mensagemParaVoltar,
  novosContatos,
  pedidoDoCliente,
} from "@/lib/inicio/essencial";
import { tarefasDoDia } from "@/lib/inicio/tarefas-do-dia";
import { linkDoWhatsapp } from "@/lib/leads/mensagem-de-prospeccao";
import { CalendarBlank, CalendarPlus, Plus, WhatsappLogo } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const POR_VEZ = 5;
const CARTAO = "min-w-0 rounded-2xl border bg-card p-4";
const SAUDACAO = { bom_dia: "Bom dia", boa_tarde: "Boa tarde", boa_noite: "Boa noite" } as const;

interface Props {
  nome: string;
  fuso: string;
  usuarioId: string;
  podeEditar: boolean;
  /** O instante em que o servidor pintou a tela — ver `page.tsx`. */
  agoraIso: string;
}

/**
 * O INÍCIO DO ESSENCIAL: a agenda de hoje, quem chegou agora e quem parou de vir, cada linha com o
 * que dá para fazer nela. Só lê o que a Agenda e os Clientes já sabem.
 */
export function InicioEssencial({ nome, fuso, usuarioId, podeEditar, agoraIso }: Props) {
  const org = useActiveOrg();
  const idioma = useTagDeIdioma();
  const { dias_para_sumido: dias } = useModeloDeCrm();
  const [agora, setAgora] = useState(() => new Date(agoraIso));
  const [abertoId, setAbertoId] = useState<string | null>(null);
  const [tarefaId, setTarefaId] = useState<string | null>(null);
  const hoje = chaveDoDia(agora, fuso);

  const recorte = useMemo(
    () => ({
      de: inicioDoDia(somarDias(hoje, -DIAS_SEM_DESFECHO), fuso).toISOString(),
      ate: inicioDoDia(somarDias(hoje, 1), fuso).toISOString(),
    }),
    [hoje, fuso],
  );
  const agenda = useAgendamentos(recorte);
  const clientes = useClientesSimples();
  const pessoas = usePessoasDaAgenda();
  const tarefas = useTarefasDoMotor();

  // Esta tela fica aberta no balcão o dia todo: o relógio anda e quem marcou pelo link aparece.
  const recarregarAgenda = agenda.refetch;
  useEffect(() => {
    const relogio = setInterval(() => {
      setAgora(new Date());
      if (document.visibilityState === "visible") void recarregarAgenda();
    }, 60_000);
    return () => clearInterval(relogio);
  }, [recarregarAgenda]);

  const { doDia, semDesfecho } = agendaDoEssencial(agenda.data ?? [], hoje, fuso);
  const valendo = doDia.filter((a) => a.situacao !== "cancelled");
  const faltam = valendo.filter((a) => faltaAtender(a, agora));
  const lista = clientes.data?.clientes ?? [];
  const novos = novosContatos(lista, hoje, fuso);
  const semVoltar = clientesSemVoltar(lista, hoje, dias);
  const paraFazer = tarefasDoDia(tarefas.tarefas, hoje, fuso);
  const tarefasDeHoje = [...paraFazer.atrasadas, ...paraFazer.hoje];

  const empresa = org?.name ?? "";
  const gerencia = roleAtLeast(org?.role, "manager");
  const nomes = new Map((pessoas.data ?? []).map((p) => [p.id, p.nome]));
  // Com um profissional só, repetir o nome em toda linha é ruído.
  const variosProfissionais = new Set(doDia.map((a) => a.responsavelId)).size > 1;

  const hora = new Intl.DateTimeFormat(idioma, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso,
  });
  const diaEHora = new Intl.DateTimeFormat(idioma, {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso,
  });
  const porExtenso = new Intl.DateTimeFormat(idioma, {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: fuso,
  }).format(agora);

  const linhaDaAgenda = (a: Agendamento, quando: string) => (
    <LinhaDaAgenda
      key={a.id}
      agendamento={a}
      quando={quando}
      agora={agora}
      profissional={variosProfissionais ? nomes.get(a.responsavelId) : undefined}
      podeAgir={podeEditar && (gerencia || a.responsavelId === usuarioId)}
      aoAbrir={() => setAbertoId(a.id)}
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-[1400px] min-w-0 flex-col gap-4 sm:p-5">
      <section className="relative overflow-hidden rounded-3xl bg-deep text-deep-foreground shadow-md">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-accent-400/25"
        />
        <div className="relative z-10 grid gap-5 p-5 sm:p-7">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight break-words sm:text-3xl">
              {SAUDACAO[saudacaoDaHora(partesNoFuso(agora, fuso).hora)]}, {nome}!
            </h1>
            <p className="mt-1 text-sm first-letter:uppercase">{porExtenso}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:max-w-xl">
            <Numero
              href="#agenda-de-hoje"
              valor={agenda.data ? valendo.length : null}
              rotulo={valendo.length === 1 ? "horário hoje" : "horários hoje"}
            />
            <Numero
              href="#novos-contatos"
              valor={clientes.data ? novos.length : null}
              rotulo={novos.length === 1 ? "contato novo" : "contatos novos"}
            />
            <Numero
              href="#sem-voltar"
              valor={clientes.data ? semVoltar.length : null}
              rotulo="sem voltar"
            />
          </div>
        </div>
      </section>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <Bloco
            id="agenda-de-hoje"
            titulo="Agenda de hoje"
            texto={
              agenda.data && valendo.length > 0
                ? faltam.length === 0
                  ? "Todos os horários de hoje já passaram."
                  : `${faltam.length === 1 ? "Falta 1 atendimento" : `Faltam ${faltam.length} atendimentos`}.`
                : undefined
            }
            acao={
              podeEditar ? (
                <Button
                  type="button"
                  className="min-h-11 shrink-0 rounded-full px-4"
                  onClick={() => abrirNovoCompromisso()}
                >
                  <Plus size={16} weight="bold" aria-hidden />
                  Agendar
                </Button>
              ) : null
            }
          >
            <Conteudo
              consulta={agenda}
              vazio={doDia.length === 0 ? "Nenhum horário marcado para hoje." : null}
            >
              <ul className="grid min-w-0 gap-2">
                {doDia.map((a) => linhaDaAgenda(a, hora.format(new Date(a.comeca))))}
              </ul>
            </Conteudo>
            <Link
              href="/app/agenda"
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              <CalendarBlank size={16} aria-hidden />
              Abrir a agenda completa
            </Link>
          </Bloco>

          {semDesfecho.length > 0 ? (
            <Bloco
              id="sem-desfecho"
              titulo="O cliente veio?"
              texto="Horários dos últimos dias sem resposta. É por aqui que o sistema sabe quem parou de voltar."
            >
              <ComMais
                itens={semDesfecho}
                desenhar={(a) => linhaDaAgenda(a, diaEHora.format(new Date(a.comeca)))}
              />
            </Bloco>
          ) : null}

          {tarefasDeHoje.length > 0 ? (
            <Bloco id="tarefas-de-hoje" titulo="Tarefas de hoje">
              <ComMais
                itens={tarefasDeHoje}
                desenhar={(tarefa) => (
                  <li
                    key={tarefa.id}
                    className="flex min-w-0 items-center gap-2 rounded-xl border px-3 py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => setTarefaId(tarefa.id)}
                      className="min-h-11 min-w-0 flex-1 text-left text-sm font-medium break-words hover:underline"
                    >
                      {tarefa.title}
                      {paraFazer.atrasadas.includes(tarefa) ? (
                        <span className="block text-sm font-normal text-error-fg">Atrasada</span>
                      ) : null}
                    </button>
                    {podeEditar ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 shrink-0 px-3"
                        aria-label={`Concluir ${tarefa.title}`}
                        onClick={() =>
                          void tarefas.editarTarefa(
                            tarefa.id,
                            { status: "done" },
                            { status: "done" },
                          )
                        }
                      >
                        Concluir
                      </Button>
                    ) : null}
                  </li>
                )}
              />
            </Bloco>
          ) : null}
        </div>

        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <Bloco
            id="novos-contatos"
            titulo="Novos contatos"
            texto={`Quem chegou nos últimos ${DIAS_DE_CONTATO_NOVO} dias.`}
          >
            <Conteudo
              consulta={clientes}
              vazio={novos.length === 0 ? "Ninguém novo nos últimos dias." : null}
            >
              <ComMais
                itens={novos}
                desenhar={(c) => (
                  <LinhaDoCliente
                    key={c.id}
                    cliente={c}
                    detalhe={
                      c.proximo_horario
                        ? `Marcou para ${diaEHora.format(new Date(c.proximo_horario))}`
                        : `Chegou ${haQuantoTempo(chaveDoDia(new Date(c.entrou_em), fuso), hoje)}`
                    }
                    mensagem={mensagemDeBoasVindas(c.nome, empresa)}
                    podeAgendar={podeEditar && !c.proximo_horario}
                  />
                )}
              />
            </Conteudo>
          </Bloco>

          <Bloco
            id="sem-voltar"
            titulo="Sem voltar"
            texto={`Clientes que não vêm há mais de ${dias} dias e não têm horário marcado.`}
          >
            <Conteudo
              consulta={clientes}
              vazio={
                semVoltar.length > 0
                  ? null
                  : lista.some((c) => c.visitas > 0)
                    ? "Ninguém sumido. Quem já veio voltou ou tem horário marcado."
                    : 'Ainda não há visitas registradas. Marque "Compareceu" nos atendimentos e o sistema avisa aqui quem parar de vir.'
              }
            >
              <ComMais
                itens={semVoltar}
                desenhar={(c) => (
                  <LinhaDoCliente
                    key={c.id}
                    cliente={c}
                    detalhe={`Última visita ${haQuantoTempo(c.ultima_visita!, hoje)}`}
                    mensagem={mensagemParaVoltar(c.nome, empresa)}
                    podeAgendar={podeEditar}
                  />
                )}
              />
            </Conteudo>
          </Bloco>
        </div>
      </div>

      {abertoId ? (
        <PaginaDoCompromisso
          id={abertoId}
          podeEditar={podeEditar}
          onClose={() => setAbertoId(null)}
        />
      ) : null}
      {tarefaId ? (
        <TarefasMotorClient
          key={tarefaId}
          soPainel
          abrirInicial={tarefaId}
          aoFecharPainel={() => setTarefaId(null)}
          fuso={fuso}
          usuarioId={usuarioId}
          podeEditar={podeEditar}
          podeConfigurar={false}
          agoraIso={agoraIso}
        />
      ) : null}
    </div>
  );
}

function Numero({ href, valor, rotulo }: { href: string; valor: number | null; rotulo: string }) {
  return (
    <a
      href={href}
      className="min-w-0 rounded-2xl bg-white/14 p-3 transition-colors hover:bg-white/20"
    >
      <span className="block text-2xl font-bold tabular-nums">{valor ?? "–"}</span>
      <span className="block text-sm leading-tight">{rotulo}</span>
    </a>
  );
}

function Bloco({
  id,
  titulo,
  texto,
  acao,
  children,
}: {
  id: string;
  titulo: string;
  texto?: string;
  acao?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={cn(CARTAO, "scroll-mt-20")}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-titulo`} className="text-lg font-bold tracking-tight">
            {titulo}
          </h2>
          {texto ? <p className="text-sm text-muted-foreground">{texto}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Conteudo({
  consulta,
  vazio,
  children,
}: {
  consulta: { data: unknown; isError: boolean; refetch: () => unknown };
  vazio: string | null;
  children: ReactNode;
}) {
  if (consulta.data === undefined && consulta.isError)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        Não foi possível carregar.
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-full"
          onClick={() => void consulta.refetch()}
        >
          Tentar de novo
        </Button>
      </div>
    );
  if (consulta.data === undefined)
    return <p className="py-3 text-sm text-muted-foreground">Carregando…</p>;
  if (vazio)
    return <p className="rounded-xl bg-secondary/60 p-4 text-sm text-muted-foreground">{vazio}</p>;
  return <>{children}</>;
}

function ComMais<T>({
  itens,
  desenhar,
}: {
  itens: readonly T[];
  desenhar: (item: T) => ReactNode;
}) {
  const [quantos, setQuantos] = useState(POR_VEZ);
  return (
    <>
      <ul className="grid min-w-0 gap-2">{itens.slice(0, quantos).map(desenhar)}</ul>
      {itens.length > quantos ? (
        <Button
          type="button"
          variant="secondary"
          className="mt-2 min-h-11 w-full"
          onClick={() => setQuantos((n) => n + 20)}
        >
          Mostrar mais ({itens.length - quantos})
        </Button>
      ) : null}
    </>
  );
}

function LinhaDaAgenda({
  agendamento: a,
  quando,
  agora,
  profissional,
  podeAgir,
  aoAbrir,
}: {
  agendamento: Agendamento;
  quando: string;
  agora: Date;
  profissional?: string;
  podeAgir: boolean;
  aoAbrir: () => void;
}) {
  const { confirmar, resultado } = useAcoesDoCompromisso();
  const acao = podeAgir ? acaoDoMomento(a, agora) : null;
  const status = statusDoCompromisso({ status: a.situacao as "pending" }, false, true);
  const quem = a.quemSeraAtendido || a.titulo;
  const ocupado = confirmar.isPending || resultado.isPending;
  const pedido = pedidoDoCliente(a);
  return (
    <li
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border p-3",
        a.situacao === "cancelled" && "opacity-60",
      )}
    >
      <button
        type="button"
        onClick={aoAbrir}
        aria-label={`Abrir o horário de ${quem}, ${quando}`}
        className="flex min-h-11 min-w-0 flex-1 basis-56 items-center gap-3 text-left"
      >
        <span className="shrink-0 text-base font-bold tabular-nums">{quando}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold break-words">{quem}</span>
          <span className="block text-sm break-words text-muted-foreground">
            {[a.tipo, profissional].filter(Boolean).join(" · ")}
          </span>
          {pedido ? (
            <span className="block text-sm font-semibold text-warning-fg">{pedido}</span>
          ) : null}
        </span>
        <Tag cor={status.cor} className="shrink-0">
          {status.rotulo}
        </Tag>
      </button>
      {acao === "confirmar" ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 px-3 max-sm:w-full"
          disabled={ocupado}
          onClick={() => confirmar.mutate(a.id)}
        >
          Confirmar
        </Button>
      ) : acao === "desfecho" ? (
        <div className="grid grid-cols-2 gap-2 max-sm:w-full">
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 px-3"
            disabled={ocupado}
            onClick={() => resultado.mutate({ id: a.id, opcao: "compareceu", leadId: null })}
          >
            Compareceu
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            disabled={ocupado}
            onClick={() => resultado.mutate({ id: a.id, opcao: "no_show", leadId: null })}
          >
            Faltou
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function LinhaDoCliente({
  cliente: c,
  detalhe,
  mensagem,
  podeAgendar,
}: {
  cliente: ClienteSimples;
  detalhe: string;
  mensagem: string;
  podeAgendar: boolean;
}) {
  const whatsapp = c.nao_chamar ? null : linkDoWhatsapp(c.telefone, mensagem);
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border p-3">
      <Link href={`/app/contacts/${c.id}`} className="group min-w-0 flex-1 basis-44">
        <span className="block text-base font-semibold break-words group-hover:underline">
          {c.nome}
        </span>
        <span className="block text-sm text-muted-foreground">{detalhe}</span>
        {c.telefone && telefoneNaTela(c.telefone) !== c.nome ? (
          <span className="block text-sm text-muted-foreground">{telefoneNaTela(c.telefone)}</span>
        ) : null}
      </Link>
      <div className="flex gap-2 max-sm:w-full">
        {whatsapp ? (
          <Button asChild variant="outline" className="min-h-11 flex-1 px-3">
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Chamar ${c.nome} no WhatsApp`}
            >
              <WhatsappLogo size={16} aria-hidden />
              Chamar
            </a>
          </Button>
        ) : null}
        {podeAgendar ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1 px-3"
            aria-label={`Agendar para ${c.nome}`}
            onClick={() => abrirNovoCompromisso({ contactId: c.id })}
          >
            <CalendarPlus size={16} aria-hidden />
            Agendar
          </Button>
        ) : null}
      </div>
    </li>
  );
}
