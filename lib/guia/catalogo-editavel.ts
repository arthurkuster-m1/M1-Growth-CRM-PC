/**
 * A CONFIGURAÇÃO DO GUIA — funções PURAS. O catálogo de tarefas nasce em código (`trilha.ts`); a
 * agência o edita em "Configuração do Guia" e as edições (`AjusteDeAcao`) são aplicadas POR CIMA:
 * tarefa do catálogo ajustada ou escondida, tarefa nova da agência, subtarefas e links editáveis.
 * Vale para todas as empresas da instalação. Campo nulo no ajuste = mantém o do catálogo;
 * texto vazio ("") = limpa (dica, link, passo, motor).
 */
import { z } from "zod";

import {
  AREAS,
  AREAS_DA_FASE,
  FASES_DA_TRILHA,
  MODELOS_DE_FECHAMENTO,
  MOTORES,
  RECORRENCIAS,
  type AcaoDaTrilha,
  type AreaDaTrilha,
  type ConfiguracaoDaAcao,
  type FaseDaTrilha,
  type PrazoDaAcao,
  type QuemFaz,
  type TipoDeAcao,
} from "./trilha";

export interface AjusteDeAcao {
  id: string;
  custom: boolean;
  oculta: boolean;
  fase: FaseDaTrilha | null;
  area: AreaDaTrilha | null;
  titulo: string | null;
  tipo: TipoDeAcao | null;
  quem: QuemFaz | null;
  prazo: PrazoDaAcao | null;
  onde: string | null;
  href: string | null;
  dica: string | null;
  passo: string | null;
  motor: string | null;
  rapida: "pula" | "revisa" | null;
  configuracoes: ConfiguracaoDaAcao[] | null;
  ordem: number;
  /** A posição dada pela agência dentro da fase e área; nulo = a do catálogo. */
  posicao: number | null;
}

/** O código de área que entra no id (F1.ON.03). */
export const CODIGO_DA_AREA: Record<AreaDaTrilha, string> = {
  onboarding: "ON",
  produto: "PO",
  marketing: "MK",
  vendas: "VE",
  financeiro: "FI",
  motores: "MO",
  cs: "CS",
  gestao: "GT",
};

/** Endereço do app (começa com uma barra) ou https; nada de `javascript:` nem de `//host`. */
export const hrefValido = (h: string): boolean =>
  h === "" || /^\/(?!\/)[^\s]*$/.test(h) || /^https:\/\/[^\s]+$/i.test(h);

const texto = (max: number) => z.string().trim().max(max);
const hrefSchema = texto(500).refine(hrefValido, {
  message: "Use um endereço do app (/app/…) ou https.",
});

export const prazoSchema = z.union([
  z
    .object({ dias: z.tuple([z.number().int().min(1).max(365), z.number().int().min(1).max(365)]) })
    .strict()
    .refine((p) => p.dias[0] <= p.dias[1], { message: "O primeiro dia vem antes do último." }),
  z.object({ recorrencia: z.enum(RECORRENCIAS) }).strict(),
  z.object({ sobDemanda: z.literal(true) }).strict(),
]);

export const configuracaoSchema = z
  .object({
    id: z
      .string()
      .regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}\.c[0-9]{1,2}$/)
      .optional(),
    texto: texto(200).min(1),
    href: hrefSchema.optional(),
    passo: z
      .string()
      .regex(/^P[0-9.]{2,5}$/)
      .optional(),
  })
  .strict();

/** O que a tela manda ao salvar: sem `id` e com `fase` + `area`, cria tarefa nova; com `id`, ajusta. */
export const editarAcaoSchema = z
  .object({
    id: z
      .string()
      .regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}$/)
      .optional(),
    fase: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    area: z.enum(AREAS).optional(),
    titulo: texto(200).min(1).optional(),
    tipo: z.enum(["ciencia", "arte"]).optional(),
    quem: z.enum(["agencia", "cliente", "ambos"]).optional(),
    prazo: prazoSchema.optional(),
    onde: texto(200).optional(),
    href: hrefSchema.optional(),
    dica: texto(1000).optional(),
    passo: z
      .string()
      .regex(/^(P[0-9.]{2,5})?$/)
      .optional(),
    motor: z.enum(["", ...MOTORES.map((m) => m.id)] as [string, ...string[]]).optional(),
    rapida: z.enum(["pula", "revisa"]).optional(),
    configuracoes: z.array(configuracaoSchema).max(30).optional(),
  })
  .strict()
  .refine(
    (v) => v.id !== undefined || (v.fase !== undefined && v.area !== undefined && !!v.titulo),
    {
      message: "Para criar uma tarefa, informe fase, área e título.",
    },
  )
  .refine(
    (v) => v.fase === undefined || v.area === undefined || AREAS_DA_FASE[v.fase].includes(v.area),
    {
      message: "Esta área não existe nesta fase.",
    },
  );

export type EdicaoDeAcao = z.infer<typeof editarAcaoSchema>;

/** O próximo número livre (de 50 a 99) para uma tarefa nova da fase e área; `null` se acabou. */
export function proximoIdDeTarefaPropria(
  fase: FaseDaTrilha,
  area: AreaDaTrilha,
  usados: Iterable<string>,
): string | null {
  const prefixo = `F${fase}.${CODIGO_DA_AREA[area]}.`;
  const ocupados = new Set(
    [...usados].filter((i) => i.startsWith(prefixo)).map((i) => Number(i.slice(prefixo.length))),
  );
  for (let n = 50; n <= 99; n++) if (!ocupados.has(n)) return `${prefixo}${n}`;
  return null;
}

/** Dá id às subtarefas novas (`<tarefa>.c<n>`), sem reaproveitar o de nenhuma que já existe. */
export function atribuirIdsDeSubtarefa(
  acaoId: string,
  configs: ReadonlyArray<{
    id?: string;
    texto: string;
    href?: string;
    passo?: string;
    soFechamento?: readonly string[];
  }>,
  jaExistentes: Iterable<string> = [],
): ConfiguracaoDaAcao[] {
  const usados = new Set<string>([
    ...jaExistentes,
    ...configs.flatMap((c) => (c.id ? [c.id] : [])),
  ]);
  let proximo = 1;
  const novoId = (): string => {
    while (usados.has(`${acaoId}.c${proximo}`)) proximo++;
    const id = `${acaoId}.c${proximo}`;
    usados.add(id);
    return id;
  };
  return configs.map((c) => ({
    id: c.id ?? novoId(),
    texto: c.texto,
    ...(c.href ? { href: c.href } : {}),
    ...(c.passo ? { passo: c.passo } : {}),
    ...(c.soFechamento?.length
      ? { soFechamento: c.soFechamento as ConfiguracaoDaAcao["soFechamento"] }
      : {}),
  }));
}

const limpa = <T extends string | undefined>(novo: string | null, antigo: T): string | undefined =>
  novo === null ? antigo : novo === "" ? undefined : novo;

/** O catálogo em código com as edições da agência por cima, na ordem: o de código e, depois, as novas. */
export function mesclarCatalogo(
  base: readonly AcaoDaTrilha[],
  ajustes: readonly AjusteDeAcao[],
): AcaoDaTrilha[] {
  const porId = new Map(ajustes.map((a) => [a.id, a]));
  const ids = new Set(base.map((x) => x.id));
  const saida: AcaoDaTrilha[] = [];

  for (const x of base) {
    const a = porId.get(x.id);
    if (!a) {
      saida.push(x);
      continue;
    }
    if (a.oculta) continue;
    const href = limpa(a.href, x.href);
    const dica = limpa(a.dica, x.dica);
    const passo = limpa(a.passo, x.passo);
    const motor = limpa(a.motor, x.motor);
    const { href: _h, dica: _d, passo: _p, motor: _m, ...resto } = x;
    void _h;
    void _d;
    void _p;
    void _m;
    saida.push({
      ...resto,
      titulo: a.titulo ?? x.titulo,
      tipo: a.tipo ?? x.tipo,
      quem: a.quem ?? x.quem,
      prazo: a.prazo ?? x.prazo,
      onde: a.onde ?? x.onde,
      ...(href ? { href } : {}),
      ...(dica ? { dica } : {}),
      ...(passo ? { passo } : {}),
      ...(motor ? { motor: motor as AcaoDaTrilha["motor"] } : {}),
      ...(a.rapida ? { rapida: a.rapida } : x.rapida ? { rapida: x.rapida } : {}),
      ...((a.configuracoes ?? x.configuracoes)
        ? { configuracoes: a.configuracoes ?? x.configuracoes }
        : {}),
    });
  }

  const proprias = ajustes
    .filter((a) => a.custom && !a.oculta && !ids.has(a.id))
    .sort((p, q) => p.ordem - q.ordem);
  for (const a of proprias) {
    if (!a.fase || !a.area || !a.titulo || !a.tipo || !a.quem || !a.prazo) continue;
    saida.push({
      id: a.id,
      fase: a.fase,
      area: a.area,
      titulo: a.titulo,
      tipo: a.tipo,
      quem: a.quem,
      prazo: a.prazo,
      suporte: "parcial",
      onde: a.onde || "Manual",
      propria: true,
      ...(a.href ? { href: a.href } : {}),
      ...(a.dica ? { dica: a.dica } : {}),
      ...(a.passo ? { passo: a.passo } : {}),
      ...(a.motor ? { motor: a.motor as AcaoDaTrilha["motor"] } : {}),
      ...(a.rapida ? { rapida: a.rapida } : {}),
      ...(a.configuracoes ? { configuracoes: a.configuracoes } : {}),
    });
  }

  // A ordem da tela: fase, depois área (na ordem da fase), depois a posição. Numa área em que a
  // agência reordenou, as tarefas com posição vêm primeiro; as sem posição (novas) vão ao fim.
  const fases = new Map<FaseDaTrilha, number>(FASES_DA_TRILHA.map((f, i) => [f, i]));
  const areaDe = (x: AcaoDaTrilha) => AREAS_DA_FASE[x.fase].indexOf(x.area);
  const posicoes = new Map(
    ajustes.flatMap((a) => (a.posicao === null ? [] : [[a.id, a.posicao] as const])),
  );
  const grupoComPosicao = new Set(
    saida.filter((x) => posicoes.has(x.id)).map((x) => `${x.fase}|${x.area}`),
  );
  const chave = (x: AcaoDaTrilha, i: number): number => {
    const p = posicoes.get(x.id);
    if (p !== undefined) return p;
    return grupoComPosicao.has(`${x.fase}|${x.area}`) ? 1_000_000 + i : i;
  };
  return saida
    .map((x, i) => ({ x, i, k: chave(x, i) }))
    .sort(
      (p, q) =>
        (fases.get(p.x.fase) ?? 0) - (fases.get(q.x.fase) ?? 0) ||
        areaDe(p.x) - areaDe(q.x) ||
        p.k - q.k ||
        p.i - q.i,
    )
    .map(({ x }) => x);
}
