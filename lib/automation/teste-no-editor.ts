/**
 * O que atravessa o diagrama enquanto a pessoa executa os passos um a um: a saída de um passo é a entrada do
 * próximo, respeitando o caminho que cada lead tomou na condição. Puro; quem executa é a rota `testar`.
 */
import type { AlvoDoGatilho } from "@/lib/automation/leads-do-gatilho";
import { mesmaSaida, type Desenho } from "@/lib/automation/editor-de-fluxo";
import type { ItemTestado } from "@/lib/automation/testar-passo";
import type { SaidaDoPasso } from "@/lib/automation/variaveis";

/** Falam com o cliente: poucos por vez, e a tela pede confirmação. */
const ENVIAM = new Set(["send_whatsapp_message", "send_ai_message"]);
export const passoEnvia = (no: { type: string; config: unknown }) =>
  no.type === "crm_action" &&
  ENVIAM.has((no.config as { action?: { type?: string } }).action?.type ?? "");
export const limiteDoTeste = (no: { type: string; config: unknown }) => (passoEnvia(no) ? 10 : 50);

export interface ItemDoTeste extends AlvoDoGatilho {
  /** O que cada passo já executado produziu para este lead. */
  passos: Record<string, SaidaDoPasso>;
}
export interface ItemNaSaida
  extends ItemDoTeste, Pick<ItemTestado, "resultado" | "explicacao" | "saida" | "ramo"> {}

/** Por passo, o resultado da última execução dele no editor. */
export type Testes = Readonly<Record<string, readonly ItemNaSaida[]>>;

export const chaveDoItem = (i: Pick<AlvoDoGatilho, "contact_id" | "lead_id" | "appointment_id">) =>
  i.appointment_id ?? i.lead_id ?? i.contact_id ?? "";

export const doGatilho = (alvos: readonly AlvoDoGatilho[]): ItemNaSaida[] =>
  alvos.map((a) => ({
    ...a,
    passos: {},
    resultado: "ok",
    explicacao: null,
    saida: {},
    ramo: null,
  }));

export interface Entrada {
  itens: ItemDoTeste[];
  /** Passos do caminho que ainda não foram executados: os dados passaram por eles sem mudar. */
  pulados: string[];
}

/**
 * Os leads que chegam a um passo. Passo do caminho ainda não executado deixa passar o que recebeu, para dar para
 * testar o quinto sem mandar a mensagem do segundo.
 */
export function entradaDo(desenho: Desenho, testes: Testes, noId: string): Entrada {
  const pulados = new Set<string>();
  const saidaDe = (id: string, vistos: ReadonlySet<string>): ItemDoTeste[] => {
    const itens: ItemDoTeste[] = [];
    for (const seta of desenho.setas.filter((e) => e.target === id)) {
      if (vistos.has(seta.source)) continue;
      const feitos = testes[seta.source];
      if (feitos) {
        itens.push(
          ...feitos
            .filter(
              (i) =>
                i.ramo === null || mesmaSaida({ origem: seta.source, condition: i.ramo }, seta),
            )
            .map((i) => ({
              contact_id: i.contact_id,
              lead_id: i.lead_id,
              appointment_id: i.appointment_id,
              foto: i.foto,
              passos: { ...i.passos, [seta.source]: i.saida },
            })),
        );
        continue;
      }
      if (desenho.nos.find((n) => n.id === seta.source)?.type === "trigger") continue;
      pulados.add(seta.source);
      itens.push(...saidaDe(seta.source, new Set([...vistos, id])));
    }
    // Dois caminhos que se reencontram trazem o mesmo lead: ele entra uma vez.
    const unicos = new Map(itens.map((i) => [chaveDoItem(i), i]));
    return [...unicos.values()];
  };
  const itens = saidaDe(noId, new Set([noId]));
  return { itens, pulados: [...pulados] };
}

/** Os passos que vêm antes, do mais perto para o gatilho. */
export function passosAntes(desenho: Desenho, noId: string): string[] {
  const vistos: string[] = [];
  const fila = [noId];
  while (fila.length > 0) {
    const id = fila.shift()!;
    for (const e of desenho.setas) {
      if (e.target !== id || e.source === noId || vistos.includes(e.source)) continue;
      vistos.push(e.source);
      fila.push(e.source);
    }
  }
  return vistos;
}

/** Mudou o passo: o que ele e os seguintes tinham mostrado já não vale. */
export function semTestesDepoisDe(desenho: Desenho, testes: Testes, noId: string): Testes {
  const fora = new Set([noId]);
  const fila = [noId];
  while (fila.length > 0) {
    const id = fila.shift()!;
    for (const e of desenho.setas) {
      if (e.source !== id || fora.has(e.target)) continue;
      fora.add(e.target);
      fila.push(e.target);
    }
  }
  return Object.fromEntries(Object.entries(testes).filter(([id]) => !fora.has(id)));
}
