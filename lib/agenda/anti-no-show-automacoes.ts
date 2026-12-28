/**
 * O anti no-show virado automações: cada parte do antigo fluxo é um diagrama que a pessoa vê e edita em
 * Automações. Puro.
 */
import { montarModelo, type PassoDoModelo } from "@/lib/automation/modelos-de-automacao";

export interface PlanoAntiNoShow {
  nome: string;
  /** Nomes dos tipos de atendimento; vazio = todos. */
  tipos: string[];
  /** Horas antes, sem confirmação, vira tarefa de ligar. Nulo = não cria. */
  ligarHorasAntes: number | null;
  tagConfirmou: string;
  tagFaltou: string;
  /** Dias até a tarefa de remarcar quem faltou. Nulo = não cria. */
  remarcarDias: number | null;
  tentativas: number;
  intervaloDias: number;
}

const DIA = 86_400_000;

const esperar = (dias: number): PassoDoModelo => ({
  passo: "wait",
  nome: dias === 1 ? "Esperar 1 dia" : `Esperar ${dias} dias`,
  config: { mode: "fixed", duration_ms: dias * DIA },
});
const tarefa = (nome: string, titulo: string): PassoDoModelo => ({
  passo: "create_task",
  nome,
  config: { titulo, vence_em_dias: 0, atribuir_a: "dono_do_lead", prioridade: "high" },
});
const tag = (t: string): PassoDoModelo => ({
  passo: "add_tag",
  nome: `Marcar como “${t}”`,
  config: { tags: [t], alvo: "contato" },
});

export function montarAntiNoShow(plano: PlanoAntiNoShow) {
  const condicoes = plano.tipos.length
    ? [
        {
          field: "event.event_type_name",
          op: "contains",
          value: plano.tipos[0],
          values: plano.tipos,
        },
      ]
    : [];
  const montar = (
    parte: string,
    event_type: string,
    passos: PassoDoModelo[],
    config?: Record<string, unknown>,
  ) => ({
    nome: `${plano.nome}: ${parte}`,
    ...montarModelo({
      id: "anti-no-show",
      titulo: parte,
      descricao: "",
      gatilho: {
        kind: "event",
        params: { event_type, conditions: condicoes, ...(config ? { config } : {}) },
      },
      passos,
    }),
  });

  const saida: Array<ReturnType<typeof montar>> = [];
  if (plano.ligarHorasAntes !== null) {
    saida.push(
      montar(
        "ligar para quem não confirmou",
        "appointment.upcoming",
        [tarefa("Ligar", "Sem confirmação: ligar para {{contact.name}}")],
        { horas: plano.ligarHorasAntes, so_sem_confirmacao: true },
      ),
    );
  }
  if (plano.tagConfirmou.trim()) {
    saida.push(
      montar("confirmou", "appointment.confirmed", [tag(plano.tagConfirmou.trim().slice(0, 30))]),
    );
  }
  const faltou: PassoDoModelo[] = [];
  if (plano.tagFaltou.trim()) faltou.push(tag(plano.tagFaltou.trim().slice(0, 30)));
  if (plano.remarcarDias !== null) {
    if (plano.remarcarDias > 0) faltou.push(esperar(plano.remarcarDias));
    for (let i = 1; i <= plano.tentativas; i++) {
      if (i > 1) faltou.push(esperar(plano.intervaloDias));
      faltou.push(
        tarefa(
          `Remarcar (${i} de ${plano.tentativas})`,
          `Remarcar {{contact.name}}, que faltou (tentativa ${i} de ${plano.tentativas})`,
        ),
      );
    }
  }
  if (faltou.length) saida.push(montar("faltou", "appointment.no_show", faltou));
  return saida;
}
