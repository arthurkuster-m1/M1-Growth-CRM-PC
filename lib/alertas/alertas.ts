/**
 * O ALERTA, num formato só (trazido do app Gestão de Frota, 25/12/2026).
 *
 * Toda lista de alertas do app desenha isto: UMA linha por assunto ("quem ou o quê | o que
 * aconteceu"), e uma setinha que abre o contexto inteiro com os botões que levam ao lugar certo.
 * Os alertas do mesmo assunto (o mesmo lead, a mesma conexão) viram um item só, com a contagem.
 *
 * Módulo puro. Cada origem tem o seu tradutor para `Alerta`: `da-central.ts`, `da-pessoa.ts` e os
 * componentes do painel da agência e das Finanças.
 */
export type TomDoAlerta = "alta" | "media" | "info" | "neutra";

export interface BotaoDoAlerta {
  rotulo: string;
  href: string;
}

/** Um dado de quem é o alerta (Lead, Telefone, Negócio…), mostrado ao abrir a linha. */
export interface DadoDoAlerta {
  rotulo: string;
  valor: string;
}

export interface Alerta {
  id: string;
  /** Muda quando a situação muda. É o que "ocultar" guarda: com chave nova, o alerta volta. */
  chave: string;
  /** Alertas com o mesmo assunto viram um item só. */
  assunto: string;
  /** De quem ou do que se trata: o nome do lead, da conexão, da empresa. */
  titulo: string;
  /** O que aconteceu ou o que fazer, em poucas palavras. */
  rotulo: string;
  /** O rótulo do item quando ele junta alertas diferentes ("Verificar lead"). */
  rotuloDoGrupo?: string;
  tom: TomDoAlerta;
  /** Quem é, em campos. É do ASSUNTO: aparece uma vez por item, não uma por alerta. */
  dados?: DadoDoAlerta[];
  /** A página de quem é o alerta (a ficha do lead). Também é do assunto. */
  ficha?: BotaoDoAlerta;
  /** A frase inteira, quando diz mais que o rótulo. */
  frase?: string;
  /** O contexto: o que está acontecendo, o detalhe registrado, o que fazer. */
  textos: string[];
  /** Onde se resolve. O primeiro é o destino do toque na linha. */
  botoes: BotaoDoAlerta[];
  /** Quanto do limite já foi usado (1 = 100%): desenha uma barra. */
  uso?: number;
  /** Instante (ISO) em que aconteceu. */
  quando?: string;
}

export interface GrupoDeAlertas {
  id: string;
  titulo: string;
  rotulo: string;
  tom: TomDoAlerta;
  /** Onde o toque na linha leva; sem destino, o toque abre os detalhes. */
  href: string | null;
  dados: DadoDoAlerta[];
  ficha: BotaoDoAlerta | null;
  itens: Alerta[];
}

const PESO: Record<TomDoAlerta, number> = { alta: 3, media: 2, info: 1, neutra: 0 };

/** Junta os alertas do mesmo assunto. Mantém a ordem recebida: o item fica onde está o primeiro. */
export function agruparAlertas(alertas: readonly Alerta[]): GrupoDeAlertas[] {
  const porAssunto = new Map<string, Alerta[]>();
  for (const a of alertas) {
    const grupo = porAssunto.get(a.assunto);
    if (grupo) grupo.push(a);
    else porAssunto.set(a.assunto, [a]);
  }
  return [...porAssunto].map(([id, itens]) => {
    const primeiro = itens[0]!;
    const ficha = itens.find((a) => a.ficha)?.ficha ?? null;
    const mesmoRotulo = itens.every((a) => a.rotulo === primeiro.rotulo);
    return {
      id,
      titulo: primeiro.titulo,
      rotulo: mesmoRotulo ? primeiro.rotulo : (primeiro.rotuloDoGrupo ?? "Verificar"),
      tom: itens.reduce<TomDoAlerta>((t, a) => (PESO[a.tom] > PESO[t] ? a.tom : t), "neutra"),
      // Um alerta: vai direto aonde se resolve. Vários: vai à ficha, que reúne tudo.
      href:
        (itens.length > 1 ? ficha?.href : undefined) ??
        primeiro.botoes[0]?.href ??
        ficha?.href ??
        null,
      dados: itens.find((a) => a.dados?.length)?.dados ?? [],
      ficha,
      itens,
    };
  });
}

/** O tom do contador do cabeçalho: vermelho se houver algum grave. */
export const temAlertaGrave = (grupos: readonly GrupoDeAlertas[]) =>
  grupos.some((g) => g.tom === "alta");

/** Impressão curta de um texto, para a chave mudar quando o alerta é reescrito. */
export function impressao(texto: string): string {
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h * 33) ^ texto.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/**
 * A chave de um alerta CALCULADO na hora (sem registro próprio no banco): ocultar vale até o fim do
 * dia. Sem isto, ocultar "WhatsApp desconectado" hoje esconderia também a queda do mês que vem.
 */
export const chaveDoDia = (id: string, agora = new Date()) =>
  `${id}:${agora.toLocaleDateString("sv-SE")}`;
