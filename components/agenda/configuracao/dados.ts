"use client";

import { useQuery } from "@tanstack/react-query";

import type { CalendarCatalog } from "@/components/agenda/AgendasConectadas";
import {
  useProfissionais,
  useServicos,
  type Profissional,
  type Servico,
} from "@/components/agenda/essencial/dados";
import { atendentesDoTipoNaMatriz, useMatrizDeAtendentes } from "@/components/agenda/equipe-hooks";
import { passoQueFalta, situacaoDoTipo } from "@/lib/agenda/situacao-da-agenda";
import { apiClient } from "@/lib/api/client";

export const nomeDe = (p: Pick<Profissional, "nome">) => p.nome ?? "Pessoa da equipe";

/** Tudo que a configuração da Agenda (plano Completo) precisa saber, já cruzado. */
export function useConfiguracaoDaAgenda() {
  const tipos = useServicos();
  const pessoas = useProfissionais();
  const matriz = useMatrizDeAtendentes();
  const consultas = [tipos, pessoas, matriz];
  const lista = tipos.data ?? [];
  const equipe = pessoas.data ?? [];

  const quemAtende = (tipo: Servico): Profissional[] => {
    // A matriz só traz tipos ligados; para o desligado vale o responsável gravado nele.
    const ids = matriz.data?.tipos.some((t) => t.id === tipo.id)
      ? atendentesDoTipoNaMatriz(matriz.data, tipo.id)
      : (matriz.data?.matriz ?? [])
          .filter((l) => l.event_type_id === tipo.id && l.is_active)
          .map((l) => l.user_id);
    const quem = ids.length > 0 ? ids : [tipo.default_owner_user_id];
    return equipe.filter((p) => quem.includes(p.user_id));
  };
  const situacao = (tipo: Servico) =>
    situacaoDoTipo(
      tipo.horarios,
      quemAtende(tipo).map((p) => p.horarios),
      Boolean(tipo.evento),
    );
  const ativos = lista.filter((t) => t.is_active);
  const tiposDe = (userId: string) =>
    ativos.filter((t) => quemAtende(t).some((p) => p.user_id === userId));

  const carregando = consultas.some((c) => c.isPending);
  const erro = consultas.some((c) => c.isError);
  return {
    carregando,
    erro,
    tentarDeNovo: () => consultas.forEach((c) => void c.refetch()),
    matriz: matriz.data,
    tipos: lista,
    ativos,
    equipe,
    /** Quem tem horário ou já foi escolhido em algum tipo. */
    atendentes: equipe.filter((p) => p.horarios.length > 0 || tiposDe(p.user_id).length > 0),
    quemAtende,
    tiposDe,
    situacao,
    falta:
      carregando || erro
        ? null
        : passoQueFalta({
            comHorario: equipe.filter((p) => p.horarios.length > 0).length,
            tiposProntos: ativos.filter((t) => situacao(t) === "pronto").length,
          }),
  };
}

export type ConfiguracaoLida = ReturnType<typeof useConfiguracaoDaAgenda>;

/** As agendas do Google de quem está logado (a mesma consulta de `AgendasConectadas`). */
export function useAgendasDoGoogle(ligado: boolean) {
  return useQuery({
    queryKey: ["agenda", "calendarios"],
    enabled: ligado,
    queryFn: async () =>
      (await apiClient.get<{ data: CalendarCatalog }>("/api/v1/agenda/google/calendarios")).data,
  });
}
