import { z } from "zod";

import type { PeriodoDoEvento } from "@/lib/agenda/evento-do-tipo";
import { QUALQUER_PROFISSIONAL } from "@/lib/agenda/pagina-publica";

/**
 * A AGENDA DE UMA LANDING PAGE: quais horários livres do CRM ela mostra. As regras ficam na ficha da
 * página (`tecnico.agenda`) e quem as aplica é o servidor, na hora de mostrar E na de marcar: mudar
 * aqui muda a página no ar, sem publicar de novo. Puro; o banco está em `agenda-da-pagina-servidor.ts`.
 */
export const DIAS_QUE_A_AGENDA_OLHA = 30;

export const PARTE_DOS_HORARIOS = [100, 75, 50, 25] as const;
export type ParteDosHorarios = (typeof PARTE_DOS_HORARIOS)[number];
export const ROTULO_DA_PARTE: Record<ParteDosHorarios, string> = {
  100: "Todos os livres",
  75: "3 de cada 4",
  50: "Metade",
  25: "1 de cada 4",
};

export const agendaDaPaginaSchema = z.object({
  /** O tipo de agendamento; vazio = o primeiro da Agenda. */
  servico: z.union([z.string().uuid(), z.literal("")]).default(""),
  profissional: z
    .union([z.string().uuid(), z.literal(QUALQUER_PROFISSIONAL)])
    .default(QUALQUER_PROFISSIONAL),
  /** Quantos dias COM horário livre aparecem (sexta + 3 = sexta, segunda e terça). 0 = todos. */
  dias: z.number().int().min(0).max(DIAS_QUE_A_AGENDA_OLHA).default(3),
  mostrar: z.union([z.literal(100), z.literal(75), z.literal(50), z.literal(25)]).default(100),
  /** Horas ("09:00") que a página nunca mostra. */
  esconder: z
    .array(z.string().regex(/^\d{2}:\d{2}$/))
    .max(96)
    .default([]),
});
export type AgendaDaPagina = z.infer<typeof agendaDaPaginaSchema>;

/** As regras gravadas na página; ficha antiga ou estragada vale o padrão. */
export function lerAgendaDaPagina(tecnico: unknown): AgendaDaPagina {
  const lida = agendaDaPaginaSchema.safeParse(
    (tecnico as { agenda?: unknown } | null)?.agenda ?? {},
  );
  return lida.success ? lida.data : agendaDaPaginaSchema.parse({});
}

/**
 * O tipo que vale quando a página não escolheu um: o ligado à campanha dela; senão o primeiro que
 * acontece toda semana. Um evento de outra campanha nunca vira o padrão sozinho se houver outro.
 */
export function servicoPadrao<T extends { id: string; evento?: PeriodoDoEvento[] | null }>(
  servicos: readonly T[],
  daCampanha: ReadonlySet<string>,
): T | undefined {
  return (
    servicos.find((s) => daCampanha.has(s.id)) ?? servicos.find((s) => !s.evento) ?? servicos[0]
  );
}

/** No evento aparecem todos os dias dele: "os próximos 3 dias" esconderia o resto do evento. */
export const regrasDoServico = (
  regras: AgendaDaPagina,
  servico: { evento?: PeriodoDoEvento[] | null },
): AgendaDaPagina => (servico.evento ? { ...regras, dias: 0 } : regras);

export interface HorarioDaPagina {
  /** O instante, para marcar. */
  inicio: string;
  /** A hora no relógio da empresa, para mostrar. */
  hora: string;
}
export interface DiaDaAgenda {
  dia: string;
  horarios: HorarioDaPagina[];
}

/** Um número de 0 a 99 que é sempre o mesmo para o mesmo texto. */
function sorteio(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) % 100;
}

/** Os horários livres que ESTA página mostra. A escolha é fixa: recarregar não muda a lista. */
export function horariosQueAPaginaMostra(
  livres: Readonly<Record<string, string[]>>,
  regras: Pick<AgendaDaPagina, "dias" | "mostrar" | "esconder">,
  /** O id da página: duas páginas escondem horários diferentes. */
  pagina: string,
  fuso: string,
): DiaDaAgenda[] {
  const relogio = new Intl.DateTimeFormat("pt-BR", {
    timeZone: fuso,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const escondidas = new Set(regras.esconder);
  const dias = Object.keys(livres)
    .sort()
    .map((dia) => {
      const possiveis = (livres[dia] ?? [])
        .map((inicio) => ({ inicio, hora: relogio.format(new Date(inicio)) }))
        .filter((h) => !escondidas.has(h.hora));
      const escolhidos = possiveis.filter((h) => sorteio(`${pagina}|${h.inicio}`) < regras.mostrar);
      // Dia com vaga nunca fica vazio só por causa do "mostrar menos".
      return { dia, horarios: escolhidos.length > 0 ? escolhidos : possiveis.slice(0, 1) };
    })
    .filter((d) => d.horarios.length > 0);
  return regras.dias > 0 ? dias.slice(0, regras.dias) : dias;
}

/** O que a ficha lê para configurar e mostrar a prévia. */
export interface DadosDaAgendaDaPagina {
  fuso: string;
  /** O tipo que a página usa quando nenhum foi escolhido; vazio só quando não há tipo nenhum. */
  padrao: string;
  /** Na ordem da Agenda. */
  servicos: {
    id: string;
    nome: string;
    minutos: number;
    /** Os dias do evento; `null` = toda semana. */
    evento: PeriodoDoEvento[] | null;
    profissionais: { id: string; nome: string }[];
  }[];
  /** Quem atende e tem o Google conectado e saudável. */
  com_google: string[];
  livres: Record<string, string[]>;
}
