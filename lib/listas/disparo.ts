/** A automação de disparos de uma campanha, montada a partir de uma abordagem. Puro. */
import { montarModelo, type PassoDoModelo } from "@/lib/automation/modelos-de-automacao";

import { FILTRO_VAZIO, GATILHO_DA_LISTA } from "./filtro";

export const TAMANHO_DA_MENSAGEM = 2000;
const DIA = 86_400_000;

export function montarDisparo(o: {
  campanhaId: string;
  abertura: string;
  retomada: string;
  /** Dias até a segunda mensagem; 0 = sem segunda mensagem. */
  retomarEmDias: number;
  porDia: number;
  canalId: string;
}) {
  const zap = (nome: string, texto: string): PassoDoModelo => ({
    passo: "send_whatsapp_message",
    nome,
    config: { template: texto.trim().slice(0, TAMANHO_DA_MENSAGEM) },
  });
  const passos: PassoDoModelo[] = [zap("Abordar", o.abertura)];
  if (o.retomarEmDias > 0 && o.retomada.trim()) {
    passos.push(
      {
        passo: "wait",
        nome: o.retomarEmDias === 1 ? "Esperar 1 dia" : `Esperar ${o.retomarEmDias} dias`,
        config: { mode: "fixed", duration_ms: o.retomarEmDias * DIA },
      },
      zap("Retomar", o.retomada),
    );
  }
  return montarModelo(
    {
      id: "disparo-da-campanha",
      titulo: "Disparo",
      descricao: "",
      gatilho: {
        kind: "event",
        params: {
          event_type: GATILHO_DA_LISTA,
          conditions: [],
          config: {
            lista_id: null,
            filtro: { ...FILTRO_VAZIO, campanha_id: o.campanhaId, abordagem: "nao_abordado" },
            repetir_dias: 0,
            por_dia: o.porDia,
          },
        },
        // Respondeu: ninguém insiste.
        cancel_on_reply: true,
      },
      passos,
    },
    { canalId: o.canalId },
  );
}

/** Modelo da campanha: criar a tarefa de ligar para quem foi abordado e não respondeu. */
export function montarLigarSemResposta(campanhaId: string) {
  return montarModelo({
    id: "ligar-sem-resposta",
    titulo: "Ligar para quem não respondeu",
    descricao: "",
    gatilho: {
      kind: "event",
      params: {
        event_type: GATILHO_DA_LISTA,
        conditions: [],
        config: {
          lista_id: null,
          filtro: { ...FILTRO_VAZIO, campanha_id: campanhaId, abordagem: "sem_resposta" },
          repetir_dias: 0,
          por_dia: null,
        },
      },
    },
    passos: [
      {
        passo: "wait",
        nome: "Esperar 2 dias",
        config: { mode: "fixed", duration_ms: 2 * DIA },
      },
      {
        passo: "create_task",
        nome: "Ligar",
        config: {
          titulo: "Ligar para {{contact.name}}, que não respondeu",
          vence_em_dias: 0,
          atribuir_a: "dono_do_lead",
          prioridade: "medium",
        },
      },
    ],
  });
}
