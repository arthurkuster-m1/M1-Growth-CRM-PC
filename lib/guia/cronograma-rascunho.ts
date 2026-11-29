/**
 * O RASCUNHO DO CRONOGRAMA — função PURA. Das ações das fases 1 e 2 que valem para o cliente e ainda
 * não estão feitas (o app lê o que já foi publicado) saem as barras do cronograma de marketing: ação,
 * semana de início e de fim. A Fase 2 começa na semana seguinte ao fim da Fase 1. O rascunho fica à
 * parte (`guia_cronograma_rascunho`) até a agência aprovar; só então vira item do cronograma real.
 * O que se repete ("toda semana") e o que é "quando houver demanda" não entram: não são barras.
 */
import { MAXIMO_DE_SEMANAS } from "@/lib/marketing/cronograma";

import { NOME_DA_FASE, type FaseDaTrilha } from "./trilha";
import { acoesQueValem, estadoDaAcao, type ContextoDaTrilha } from "./trilha-calculos";

export interface ItemDoRascunho {
  acaoId: string;
  acao: string;
  semanaInicio: number;
  semanaFim: number;
  fase: string;
  notas: string;
  ordem: number;
}

const semanaDoDia = (dia: number) => Math.floor((dia - 1) / 7) + 1;
const QUEM = { agencia: "agência", cliente: "cliente", ambos: "agência e cliente" } as const;

/** O texto que marca de qual ação do Guia a barra veio (para não duplicar ao aprovar). */
export const marcaDoGuia = (acaoId: string) => `Guia ${acaoId}`;

export function itensDoRascunho(
  ctx: ContextoDaTrilha,
  feitas: ReadonlySet<string> = new Set(),
  passosFeitos: ReadonlySet<string> = new Set(),
): ItemDoRascunho[] {
  const itens: ItemDoRascunho[] = [];
  let deslocamento = 0;
  let ordem = 0;
  for (const fase of [1, 2] as FaseDaTrilha[]) {
    let ultimaSemana = 0;
    for (const x of acoesQueValem(fase, ctx)) {
      if (!("dias" in x.prazo)) continue;
      const [ini, fim] = x.prazo.dias;
      ultimaSemana = Math.max(ultimaSemana, semanaDoDia(fim));
      if (estadoDaAcao(x, ctx, feitas, passosFeitos) === "concluida") continue;
      const semanaInicio = deslocamento + semanaDoDia(ini);
      const semanaFim = deslocamento + semanaDoDia(fim);
      if (semanaFim > MAXIMO_DE_SEMANAS) continue;
      itens.push({
        acaoId: x.id,
        acao: x.titulo.slice(0, 200),
        semanaInicio,
        semanaFim,
        fase: NOME_DA_FASE[fase],
        notas: `Quem: ${QUEM[x.quem]}. No app: ${x.onde}. ${marcaDoGuia(x.id)}`.slice(0, 500),
        ordem: ordem++,
      });
    }
    deslocamento += ultimaSemana;
  }
  return itens;
}

/** Quantas semanas o cronograma precisa mostrar para caber o rascunho. */
export const semanasNecessarias = (itens: readonly ItemDoRascunho[]): number =>
  itens.reduce((m, i) => Math.max(m, i.semanaFim), 0);
