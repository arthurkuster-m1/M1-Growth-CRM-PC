/**
 * O QUE A PESSOA MUDOU NO PLANO DO GUIA (resposta K38): o foco, a ordem e o texto das etapas, as etapas e as
 * tarefas dela e o que ela tirou. O app continua sugerindo; o que está aqui vale por cima. Funções PURAS.
 */
import { z } from "zod";

export const FOCOS = ["validar", "atendimento", "vendas", "leads", "retencao", "escala"] as const;
export type Foco = (typeof FOCOS)[number];

/** Etapa criada pela pessoa: `meu-1`, `meu-2`… */
const ID_DA_MINHA_ETAPA = /^meu-[1-9][0-9]?$/;
/** Tarefa criada pela pessoa, no formato do vínculo com Tarefas, com o código `EU`, que nenhuma área usa. */
const ID_DA_MINHA_TAREFA = /^F2\.EU\.[0-9]{2}$/;
const MAXIMO = 99;

export const ehMinhaEtapa = (id: string): boolean => ID_DA_MINHA_ETAPA.test(id);
export const ehMinhaTarefa = (id: string): boolean => ID_DA_MINHA_TAREFA.test(id);

const texto = (max: number) => z.string().trim().max(max);
const idDaEtapa = z.string().regex(/^[a-z][a-z0-9-]{1,29}$/);

const planoSchema = z.object({
  foco: z
    .object({
      id: z.enum(FOCOS).optional(),
      titulo: texto(120).optional(),
      texto: texto(600).optional(),
    })
    .optional(),
  /** As etapas na ordem em que se faz; a que falta aqui vem depois, na ordem do app. */
  ordem: z.array(idDaEtapa).max(60).optional(),
  etapas: z
    .record(
      idDaEtapa,
      z.object({
        titulo: texto(120).optional(),
        porque: texto(300).optional(),
        /** Já está pronta ou não precisa: sai do plano. */
        fora: z.boolean().optional(),
      }),
    )
    .optional(),
  minhas: z
    .array(
      z.object({
        id: z.string().regex(ID_DA_MINHA_TAREFA),
        etapa: idDaEtapa,
        titulo: texto(200).min(1),
      }),
    )
    .max(MAXIMO)
    .optional(),
  /** As tarefas do app que a pessoa tirou do plano. */
  tiradas: z
    .array(z.string().regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}$/))
    .max(300)
    .optional(),
});
export type PlanoEditado = z.infer<typeof planoSchema>;

const vazio = (o: object) => Object.keys(o).length === 0;

/** O que chegou de fora → o plano limpo, sem campo vazio; `null` = não vale ou não muda nada. */
export function limparPlano(bruto: unknown): PlanoEditado | null {
  const lido = planoSchema.safeParse(bruto);
  if (!lido.success) return null;
  const { foco, ordem, etapas, minhas, tiradas } = lido.data;
  const p: PlanoEditado = {};
  const f = {
    ...(foco?.id ? { id: foco.id } : {}),
    ...(foco?.titulo ? { titulo: foco.titulo } : {}),
    ...(foco?.texto ? { texto: foco.texto } : {}),
  };
  if (!vazio(f)) p.foco = f;
  if (ordem?.length) p.ordem = [...new Set(ordem)];
  const e = Object.fromEntries(
    Object.entries(etapas ?? {}).flatMap(([id, x]) => {
      const limpa = {
        ...(x.titulo ? { titulo: x.titulo } : {}),
        ...(x.porque ? { porque: x.porque } : {}),
        ...(x.fora ? { fora: true } : {}),
      };
      // A etapa da pessoa só existe com nome.
      return vazio(limpa) || (ehMinhaEtapa(id) && !limpa.titulo) ? [] : [[id, limpa]];
    }),
  );
  if (!vazio(e)) p.etapas = e;
  const vistas = new Set<string>();
  const m = (minhas ?? []).filter(
    (t) =>
      !vistas.has(t.id) &&
      !!vistas.add(t.id) &&
      (!ehMinhaEtapa(t.etapa) || e[t.etapa] !== undefined),
  );
  if (m.length) p.minhas = m;
  if (tiradas?.length) p.tiradas = [...new Set(tiradas)];
  return vazio(p) ? null : p;
}

type Respostas = Readonly<Record<string, { valor?: unknown } | undefined>>;

/** O plano desta empresa. A escolha antiga do foco da semana (K30) vale como "esta etapa primeiro". */
export function planoDasRespostas(r: Respostas): PlanoEditado {
  const p = limparPlano(r.K38?.valor) ?? {};
  const antiga = r.K30?.valor;
  return !p.ordem && typeof antiga === "string" && antiga ? { ...p, ordem: [antiga] } : p;
}

/** As etapas na ordem da pessoa; as que ela não ordenou vêm depois, como o app sugeriu. */
export function naOrdemDoPlano<T extends { id: string }>(
  etapas: readonly T[],
  ordem: readonly string[] | undefined,
): T[] {
  const lugar = (id: string) => {
    const i = ordem?.indexOf(id) ?? -1;
    return i < 0 ? Infinity : i;
  };
  return etapas
    .map((x, i) => ({ x, i, l: lugar(x.id) }))
    .sort((a, b) => (a.l === b.l ? a.i - b.i : a.l - b.l))
    .map(({ x }) => x);
}

const proximo = (usados: ReadonlySet<number>): number | null => {
  for (let n = 1; n <= MAXIMO; n++) if (!usados.has(n)) return n;
  return null;
};
const numeros = (ids: Iterable<string>, vale: (id: string) => boolean) =>
  new Set([...ids].filter(vale).map((id) => Number(/[0-9]+$/.exec(id)![0])));

/** Um id livre. `usados` traz também os que já viraram tarefa: id de tarefa apagada não se reaproveita. */
export function novaTarefa(usados: Iterable<string>): string | null {
  const n = proximo(numeros(usados, ehMinhaTarefa));
  return n === null ? null : `F2.EU.${String(n).padStart(2, "0")}`;
}
export function novaEtapa(usados: Iterable<string>): string | null {
  const n = proximo(numeros(usados, ehMinhaEtapa));
  return n === null ? null : `meu-${n}`;
}

// ─── o que a janela de editar mostra e devolve ────────────────────────────────────────────────

export interface EtapaNoRascunho {
  id: string;
  titulo: string;
  porque: string;
  /** Os textos do app, para saber o que mudou (vazios na etapa da pessoa). */
  tituloDoApp: string;
  porqueDoApp: string;
  fora: boolean;
  tarefas: Array<{ id: string; titulo: string; fora: boolean }>;
}

/** O rascunho → o plano a guardar, só com o que difere do app. O foco e o que não está na janela ficam. */
export function planoDoRascunho(
  antes: PlanoEditado,
  etapas: readonly EtapaNoRascunho[],
  /** A ordem que o app sugere: igual a ela, não se guarda ordem. */
  ordemDoApp: readonly string[],
): PlanoEditado | null {
  const naJanela = new Set(etapas.map((e) => e.id));
  const tarefasNaJanela = new Set(etapas.flatMap((e) => e.tarefas.map((t) => t.id)));
  const ids = etapas.map((e) => e.id);
  const igualAoApp = ids.length === ordemDoApp.length && ids.every((id, i) => id === ordemDoApp[i]);
  return limparPlano({
    foco: antes.foco,
    ordem: igualAoApp ? undefined : ids,
    etapas: {
      // Uma etapa do app que hoje não aparece (sem tarefa) guarda o que já se mudou nela.
      ...Object.fromEntries(
        Object.entries(antes.etapas ?? {}).filter(([id]) => !naJanela.has(id) && !ehMinhaEtapa(id)),
      ),
      ...Object.fromEntries(
        etapas.map((e) => [
          e.id,
          {
            titulo: e.titulo.trim() === e.tituloDoApp ? "" : e.titulo,
            porque: e.porque.trim() === e.porqueDoApp ? "" : e.porque,
            fora: e.fora,
          },
        ]),
      ),
    },
    minhas: etapas.flatMap((e) =>
      e.tarefas
        .filter((t) => ehMinhaTarefa(t.id) && !t.fora && t.titulo.trim())
        .map((t) => ({ id: t.id, etapa: e.id, titulo: t.titulo })),
    ),
    tiradas: [
      ...(antes.tiradas ?? []).filter((id) => !tarefasNaJanela.has(id)),
      ...etapas.flatMap((e) =>
        e.tarefas.filter((t) => t.fora && !ehMinhaTarefa(t.id)).map((t) => t.id),
      ),
    ],
  });
}
