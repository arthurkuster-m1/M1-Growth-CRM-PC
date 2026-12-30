"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { BOTAO, CAMPO } from "@/components/conteudo/Pecas";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { useAgendaDaPagina } from "@/hooks/marketing/useLandingPages";
import { resumoDoEvento } from "@/lib/agenda/evento-do-tipo";
import { QUALQUER_PROFISSIONAL } from "@/lib/agenda/pagina-publica";
import {
  DIAS_QUE_A_AGENDA_OLHA,
  horariosQueAPaginaMostra,
  PARTE_DOS_HORARIOS,
  regrasDoServico,
  ROTULO_DA_PARTE,
  type AgendaDaPagina,
  type DadosDaAgendaDaPagina,
  type ParteDosHorarios,
} from "@/lib/marketing/agenda-da-pagina";
import { cn } from "@/lib/utils";

const OPCOES_DE_DIAS = [1, 2, 3, 4, 5, 7, 10, 15];
const DIA = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
});
const AVISO = "rounded-xl bg-secondary p-3 text-sm";

/** A AGENDA DA PÁGINA: de qual agenda do CRM vêm os horários e quais deles aparecem. */
export function AgendaDaLp({
  pagina,
  regras,
  podeEditar,
  aoMudar,
}: {
  pagina: string;
  regras: AgendaDaPagina;
  podeEditar: boolean;
  aoMudar: (regras: AgendaDaPagina) => void;
}) {
  const { data, isLoading, error, refetch } = useAgendaDaPagina(
    pagina,
    regras.servico,
    regras.profissional,
  );
  const mudar = (parte: Partial<AgendaDaPagina>) => aoMudar({ ...regras, ...parte });
  return (
    <section
      aria-label="Agenda da página"
      className="grid grid-cols-1 gap-4 rounded-2xl border bg-background p-4"
    >
      <div>
        <h3 className="text-base font-semibold">Agenda da página</h3>
        <p className="text-sm text-muted-foreground">
          Os horários livres vêm da Agenda do CRM, e o que a pessoa marcar já entra nela. O que você
          mudar aqui vale na hora, mesmo com a página no ar.
        </p>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando a agenda…</p>
      ) : error || !data ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-error-fg">A agenda não carregou.</p>
          <button type="button" onClick={() => void refetch()} className={BOTAO}>
            Tentar de novo
          </button>
        </div>
      ) : data.servicos.length === 0 ? (
        <SemAgenda />
      ) : (
        <Regras
          pagina={pagina}
          dados={data}
          regras={regras}
          podeEditar={podeEditar}
          mudar={mudar}
        />
      )}
    </section>
  );
}

function SemAgenda() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className={cn(AVISO, "min-w-0 flex-1 basis-60")}>
        A Agenda ainda não tem horário para oferecer. Crie um tipo de agendamento, escolha quem
        atende e os horários dessa pessoa.
      </p>
      <Link href="/app/agenda" className={BOTAO}>
        Abrir a Agenda
      </Link>
    </div>
  );
}

function Regras({
  pagina,
  dados,
  regras,
  podeEditar,
  mudar,
}: {
  pagina: string;
  dados: DadosDaAgendaDaPagina;
  regras: AgendaDaPagina;
  podeEditar: boolean;
  mudar: (parte: Partial<AgendaDaPagina>) => void;
}) {
  const escolhido = dados.servicos.find((s) => s.id === regras.servico);
  const padrao = dados.servicos.find((s) => s.id === dados.padrao) ?? dados.servicos[0]!;
  const servico = escolhido ?? padrao;
  const quem =
    regras.profissional === QUALQUER_PROFISSIONAL
      ? servico.profissionais
      : servico.profissionais.filter((p) => p.id === regras.profissional);
  const semGoogle = quem.filter((p) => !dados.com_google.includes(p.id)).map((p) => p.nome);
  const mostrados = horariosQueAPaginaMostra(
    dados.livres,
    regrasDoServico(regras, servico),
    pagina,
    dados.fuso,
  );
  // Todas as horas que a agenda oferece, com as escondidas, para poder devolver.
  const horas = [
    ...new Set([
      ...horariosQueAPaginaMostra(
        dados.livres,
        { dias: 0, mostrar: 100, esconder: [] },
        pagina,
        dados.fuso,
      ).flatMap((d) => d.horarios.map((h) => h.hora)),
      ...regras.esconder,
    ]),
  ].sort();
  const dias = [...new Set([...OPCOES_DE_DIAS, regras.dias])].filter(Boolean).sort((a, b) => a - b);

  return (
    <>
      {regras.servico && !escolhido ? (
        <p className={cn(AVISO, "text-error-fg")}>
          O tipo de agendamento desta página foi desligado ou ficou sem horário, então ela não
          mostra nada. Escolha outro abaixo.
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo rotulo="Tipo de agendamento">
          <SelectDoApp
            aria-label="Tipo de agendamento"
            className={CAMPO}
            disabled={!podeEditar}
            value={regras.servico && !escolhido ? regras.servico : (escolhido?.id ?? "")}
            onChange={(e) =>
              mudar({ servico: e.target.value, profissional: QUALQUER_PROFISSIONAL, esconder: [] })
            }
          >
            <option value="">Padrão: {padrao.nome}</option>
            {regras.servico && !escolhido ? (
              <option value={regras.servico}>Desligado</option>
            ) : null}
            {dados.servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome} ({s.minutos} min)
              </option>
            ))}
          </SelectDoApp>
        </Campo>
        <Campo rotulo="Quem atende">
          <SelectDoApp
            aria-label="Quem atende"
            className={CAMPO}
            disabled={!podeEditar}
            value={regras.profissional}
            onChange={(e) => mudar({ profissional: e.target.value })}
          >
            <option value={QUALQUER_PROFISSIONAL}>Qualquer pessoa livre</option>
            {servico.profissionais.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </SelectDoApp>
        </Campo>
        <Campo rotulo="Quantos dias mostrar">
          {servico.evento ? (
            <p className={AVISO}>Todos os dias do evento: {resumoDoEvento(servico.evento)}.</p>
          ) : (
            <SelectDoApp
              aria-label="Quantos dias mostrar"
              className={CAMPO}
              disabled={!podeEditar}
              value={String(regras.dias)}
              onChange={(e) => mudar({ dias: Number(e.target.value) })}
            >
              {dias.map((d) => (
                <option key={d} value={d}>
                  {d === 1 ? "Só o próximo dia com vaga" : `Os próximos ${d} dias com vaga`}
                </option>
              ))}
              <option value="0">Todos, até {DIAS_QUE_A_AGENDA_OLHA} dias à frente</option>
            </SelectDoApp>
          )}
        </Campo>
        <Campo rotulo="Quantos horários mostrar">
          <SelectDoApp
            aria-label="Quantos horários mostrar"
            className={CAMPO}
            disabled={!podeEditar}
            value={String(regras.mostrar)}
            onChange={(e) => mudar({ mostrar: Number(e.target.value) as ParteDosHorarios })}
          >
            {PARTE_DOS_HORARIOS.map((p) => (
              <option key={p} value={p}>
                {ROTULO_DA_PARTE[p]}
              </option>
            ))}
          </SelectDoApp>
        </Campo>
      </div>

      {horas.length > 0 ? (
        <fieldset className="grid min-w-0 grid-cols-1 gap-2">
          <legend className="mb-1 text-sm font-medium">Tirar horários</legend>
          <p className="text-sm text-muted-foreground">
            Toque na hora que não deve aparecer na página. Na Agenda ela continua livre.
          </p>
          <div className="flex flex-wrap gap-2">
            {horas.map((h) => {
              const fora = regras.esconder.includes(h);
              return (
                <button
                  key={h}
                  type="button"
                  aria-pressed={fora}
                  aria-label={fora ? `${h}, fora da página` : `${h}, aparece na página`}
                  disabled={!podeEditar}
                  onClick={() =>
                    mudar({
                      esconder: fora
                        ? regras.esconder.filter((x) => x !== h)
                        : [...regras.esconder, h],
                    })
                  }
                  className={cn(
                    "min-h-11 rounded-xl border px-4 text-sm font-medium tabular-nums",
                    fora
                      ? "border-dashed text-muted-foreground line-through"
                      : "border-primary bg-primary/5",
                  )}
                >
                  {h}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="grid grid-cols-1 gap-2">
        <h4 className="text-sm font-medium">O que a página mostra agora</h4>
        {mostrados.length === 0 ? (
          <p className={AVISO}>
            {servico.evento
              ? "Nenhum horário livre nos dias do evento com estas escolhas."
              : `Nenhum horário livre nos próximos ${DIAS_QUE_A_AGENDA_OLHA} dias com estas escolhas.`}
          </p>
        ) : (
          <ul className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
            {mostrados.map((d) => (
              <li key={d.dia} className="rounded-xl border bg-card p-3 text-sm">
                <span className="block font-medium">{DIA.format(new Date(`${d.dia}T12:00Z`))}</span>
                <span className="block text-muted-foreground tabular-nums">
                  {d.horarios.map((h) => h.hora).join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {semGoogle.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className={cn(AVISO, "min-w-0 flex-1 basis-60")}>
            Sem Google Agenda conectado: {semGoogle.join(", ")}. O horário marcado fica só na Agenda
            do CRM até a pessoa conectar o Google dela.
          </p>
          <Link href="/app/agenda" className={BOTAO}>
            Conectar na Agenda
          </Link>
        </div>
      ) : (
        <p className={AVISO}>
          Google Agenda conectado: o horário marcado também vai para o Google de quem atende.
        </p>
      )}
    </>
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1.5">
      <span className="text-sm font-medium">{rotulo}</span>
      {children}
    </div>
  );
}
