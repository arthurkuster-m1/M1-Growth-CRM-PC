/**
 * A chave do livro-razão para um evento da Meta mandado por uma AUTOMAÇÃO. O livro-razão e o reenvio aceitam
 * `MetaEtapa:<uuid>`; aqui o uuid vem do NOME do evento, então o mesmo evento conta uma vez por lead, não importa
 * quantas automações o mandem.
 */
import { createHash } from "node:crypto";

import { EVENTOS_DA_META, eventoDaEtapaMeta } from "./regras-meta";

export function chaveDoEventoDaAutomacao(evento: string): `MetaEtapa:${string}` {
  const h = createHash("sha256").update(`automacao:${evento}`).digest("hex");
  return eventoDaEtapaMeta(
    `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`,
  );
}

/** Os nomes que o Histórico de conversões mostra para os eventos padrão vindos de automação. */
export function rotulosDosEventosDeAutomacao(): Array<{ eventName: string; label: string }> {
  return EVENTOS_DA_META.map((e) => ({
    eventName: chaveDoEventoDaAutomacao(e.valor),
    label: `${e.rotulo} (Meta, automação)`,
  }));
}
