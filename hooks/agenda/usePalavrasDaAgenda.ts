"use client";

import { useActiveOrgSeguro } from "@/hooks/auth/AuthProvider";
import {
  ROTULO_DA_SITUACAO,
  ROTULO_DA_SITUACAO_NO_ESSENCIAL,
  type SituacaoDoAgendamento,
} from "@/lib/agenda/tipos";

/**
 * As palavras da Agenda conforme o plano. No Essencial (barbearia, clínica de estética) é serviço,
 * profissional e atendimento, com cinco status simples; no Completo ficam as de sempre.
 */
export function usePalavrasDaAgenda() {
  const essencial = useActiveOrgSeguro()?.plano === "essencial";
  const rotulos = essencial ? ROTULO_DA_SITUACAO_NO_ESSENCIAL : ROTULO_DA_SITUACAO;
  return {
    essencial,
    situacao: (s: string) => rotulos[s as SituacaoDoAgendamento] ?? s,
    servico: essencial ? "Serviço" : "Tipo de atendimento",
    profissional: essencial ? "Profissional" : "Responsável pela reunião",
    responsavel: essencial ? "Profissional" : "Responsável",
    depoisDeComecar: essencial
      ? "Disponível depois do horário de início"
      : "Disponível quando a reunião começar",
  };
}
