"use client";

import { createContext, useContext, useState } from "react";

import { CelulaDeData } from "@/components/motor/CelulaDeData";
import { CelulaDePessoa } from "@/components/motor/CelulaDePessoa";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useOpcoesDeStatus } from "@/hooks/tarefas/useOpcoesDeStatus";
import {
  COR_PADRAO_DO_GRUPO,
  opcaoDaTarefa,
  type CorDaOpcao,
  type OpcaoDeStatus,
} from "@/lib/tarefas/opcoes-de-status";
import {
  SITUACOES_DA_TAREFA,
  estaAtrasada,
  type PrioridadeDaTarefa,
  type SituacaoDaTarefa,
  type Tarefa,
} from "@/lib/tarefas/tipos";

/**
 * AS CÉLULAS DE TAREFA DO GUIA: status, prazo, responsável e prioridade, iguais às de Tarefas (as mesmas
 * peças e as mesmas opções de status da empresa). Servem à linha da lista e ao pop-up de criar.
 */

/** O fuso e o nome da empresa, que só o servidor sabe. */
export const AmbienteDoGuia = createContext({ fuso: "America/Sao_Paulo", organizacao: "" });

const NOME_DO_GRUPO: Record<SituacaoDaTarefa, string> = {
  pending: "A fazer",
  in_progress: "Em andamento",
  done: "Concluído",
  cancelled: "Cancelado",
};

/** Sem nenhuma opção cadastrada (ou enquanto carregam), valem os quatro grupos. */
const OPCOES_DE_RESERVA: OpcaoDeStatus[] = SITUACOES_DA_TAREFA.map((grupo, position) => ({
  id: `grupo:${grupo}`,
  organization_id: "",
  name: NOME_DO_GRUPO[grupo],
  color: COR_PADRAO_DO_GRUPO[grupo],
  grupo,
  position,
}));

const PRIORIDADES: Array<{ id: PrioridadeDaTarefa; rotulo: string; cor: CorDaOpcao }> = [
  { id: "low", rotulo: "Baixa", cor: "gray" },
  { id: "medium", rotulo: "Média", cor: "blue" },
  { id: "high", rotulo: "Alta", cor: "orange" },
  { id: "urgent", rotulo: "Urgente", cor: "red" },
];

/** O que as células precisam saber da empresa. Uma leitura só, no topo da lista. */
export function useDadosDasTarefas() {
  const { fuso, organizacao } = useContext(AmbienteDoGuia);
  const tag = useTagDeIdioma();
  const [agora] = useState(() => new Date());
  const { opcoes } = useOpcoesDeStatus();
  const membros = useAssignableMembers(true);
  return {
    fuso,
    organizacao,
    tag,
    agora,
    opcoes: opcoes.length > 0 ? opcoes : OPCOES_DE_RESERVA,
    membros: (membros.data ?? []).map((m) => ({
      id: m.user_id,
      nome: m.full_name?.trim() || "Sem nome",
    })),
  };
}
export type DadosDasTarefas = ReturnType<typeof useDadosDasTarefas>;

/** O que gravar para pôr a tarefa nesta opção, e o que a tela já mostra. */
export const mudancaDeStatus = (o: OpcaoDeStatus) =>
  o.id.startsWith("grupo:")
    ? { enviar: { status: o.grupo }, local: { status: o.grupo } }
    : { enviar: { status_option_id: o.id }, local: { status_option_id: o.id, status: o.grupo } };

export function CelulaDeStatus({
  dados,
  tarefa,
  podeEditar,
  rotulo,
  motivoDaTrava,
  aoEscolher,
}: {
  dados: DadosDasTarefas;
  tarefa: Pick<Tarefa, "status" | "status_option_id">;
  podeEditar: boolean;
  rotulo: string;
  /** Por que não se muda aqui (vira a dica do status travado). */
  motivoDaTrava?: string;
  aoEscolher: (opcao: OpcaoDeStatus) => void;
}) {
  const atual = opcaoDaTarefa(tarefa, dados.opcoes);
  return (
    <span title={motivoDaTrava} className="inline-flex max-w-full">
      <SeletorDeOpcao
        compacto
        opcoes={dados.opcoes.map((o) => ({
          id: o.id,
          rotulo: o.name,
          cor: o.color,
          grupo: o.grupo,
        }))}
        valorId={atual?.id}
        podeEditar={podeEditar && !motivoDaTrava}
        rotulo={rotulo}
        secoes={SITUACOES_DA_TAREFA.map((grupo) => ({ grupo, titulo: NOME_DO_GRUPO[grupo] }))}
        aoEscolher={(id) => {
          const o = dados.opcoes.find((x) => x.id === id);
          if (o) aoEscolher(o);
        }}
      >
        <Etiqueta
          ponto
          cor={atual?.color ?? COR_PADRAO_DO_GRUPO[tarefa.status]}
          className="px-2.5 py-1.5 text-sm"
        >
          {atual?.name ?? NOME_DO_GRUPO[tarefa.status]}
        </Etiqueta>
      </SeletorDeOpcao>
    </span>
  );
}

export function CelulaDePrazo({
  dados,
  valor,
  situacao = "pending",
  podeEditar,
  rotulo,
  vazio,
  aoSalvar,
}: {
  dados: DadosDasTarefas;
  valor: string | null;
  situacao?: SituacaoDaTarefa;
  podeEditar: boolean;
  rotulo: string;
  vazio?: string;
  aoSalvar: (iso: string | null) => void;
}) {
  return (
    <CelulaDeData
      valor={valor}
      fuso={dados.fuso}
      tag={dados.tag}
      agora={dados.agora}
      podeEditar={podeEditar}
      atrasada={estaAtrasada({ due_date: valor, status: situacao }, dados.agora, dados.fuso)}
      rotulo={rotulo}
      vazioRotulo={vazio}
      aoSalvar={aoSalvar}
    />
  );
}

export function CelulaDeResponsavel({
  dados,
  valor,
  podeEditar,
  rotulo,
  compacto,
  aoEscolher,
}: {
  dados: DadosDasTarefas;
  valor: string | null;
  podeEditar: boolean;
  rotulo: string;
  compacto?: boolean;
  aoEscolher: (id: string | null) => void;
}) {
  return (
    <CelulaDePessoa
      membros={dados.membros}
      valorId={valor}
      podeEditar={podeEditar}
      rotulo={rotulo}
      compacto={compacto}
      aoEscolher={aoEscolher}
    />
  );
}

export function CelulaDePrioridade({
  valor,
  rotulo,
  aoEscolher,
}: {
  valor: PrioridadeDaTarefa;
  rotulo: string;
  aoEscolher: (p: PrioridadeDaTarefa) => void;
}) {
  const atual = PRIORIDADES.find((p) => p.id === valor) ?? PRIORIDADES[1]!;
  return (
    <SeletorDeOpcao
      opcoes={PRIORIDADES}
      valorId={atual.id}
      podeEditar
      rotulo={rotulo}
      aoEscolher={(id) => aoEscolher(id as PrioridadeDaTarefa)}
    >
      <Etiqueta cor={atual.cor} className="text-sm">
        {atual.rotulo}
      </Etiqueta>
    </SeletorDeOpcao>
  );
}
