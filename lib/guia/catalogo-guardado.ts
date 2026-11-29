/**
 * O catálogo do Guia no servidor: lê as edições da agência (`plataforma_guia_acoes`, valem para a
 * instalação inteira), põe o catálogo mesclado em vigor (`aplicarCatalogo`) e guarda em memória por
 * poucos segundos. Falha de leitura NUNCA derruba o Guia: volta ao catálogo em código.
 */
import { AsyncLocalStorage } from "node:async_hooks";

import { createAdminClient } from "@/lib/supabase/admin";

import { mesclarCatalogo, type AjusteDeAcao } from "./catalogo-editavel";
import {
  ACOES_BASE,
  definirResolvedorDeCatalogo,
  type AcaoDaTrilha,
  type AreaDaTrilha,
  type ConfiguracaoDaAcao,
  type FaseDaTrilha,
  type PrazoDaAcao,
  type QuemFaz,
  type TipoDeAcao,
} from "./trilha";

const COLUNAS =
  "id,custom,oculta,fase,area,titulo,tipo,quem,prazo,onde,href,dica,passo,motor,rapida,configuracoes,ordem,posicao";
const VALIDADE_MS = 10_000;

interface Linha {
  id: string;
  custom: boolean;
  oculta: boolean;
  fase: number | null;
  area: string | null;
  titulo: string | null;
  tipo: string | null;
  quem: string | null;
  prazo: unknown;
  onde: string | null;
  href: string | null;
  dica: string | null;
  passo: string | null;
  motor: string | null;
  rapida: string | null;
  configuracoes: unknown;
  ordem: number | string;
  posicao: number | string | null;
}

export const ajusteDaLinha = (l: Linha): AjusteDeAcao => ({
  id: l.id,
  custom: l.custom,
  oculta: l.oculta,
  fase: (l.fase as FaseDaTrilha | null) ?? null,
  area: (l.area as AreaDaTrilha | null) ?? null,
  titulo: l.titulo,
  tipo: (l.tipo as TipoDeAcao | null) ?? null,
  quem: (l.quem as QuemFaz | null) ?? null,
  prazo: (l.prazo as PrazoDaAcao | null) ?? null,
  onde: l.onde,
  href: l.href,
  dica: l.dica,
  passo: l.passo,
  motor: l.motor,
  rapida: (l.rapida as "pula" | "revisa" | null) ?? null,
  configuracoes: Array.isArray(l.configuracoes) ? (l.configuracoes as ConfiguracaoDaAcao[]) : null,
  ordem: Number(l.ordem),
  posicao: l.posicao === null || l.posicao === undefined ? null : Number(l.posicao),
});

/** Quem responde pelo catálogo da requisição: um armazém por requisição (nunca vaza entre empresas). */
const armazem = new AsyncLocalStorage<readonly AcaoDaTrilha[]>();
definirResolvedorDeCatalogo(() => armazem.getStore());

interface Guardado {
  em: number;
  ajustes: AjusteDeAcao[];
}
let doPadrao: Guardado | null = null;
const dasEmpresas = new Map<string, Guardado>();

/** Esquece o que está em memória (depois de a agência salvar, a próxima leitura é do banco). */
export const esquecerCatalogoGuardado = (): void => {
  doPadrao = null;
  dasEmpresas.clear();
};

/**
 * As edições da agência: as do PADRÃO (`empresaId` ausente) ou as de UMA empresa.
 * `disponivel: false` quando falta a migration (0716 do padrão, 0718 da empresa).
 */
export async function lerAjustes(
  empresaId?: string | null,
): Promise<{ disponivel: boolean; ajustes: AjusteDeAcao[] }> {
  const admin = createAdminClient();
  const { data, error } = empresaId
    ? await admin.from("guia_acoes_da_empresa").select(COLUNAS).eq("organization_id", empresaId)
    : await admin.from("plataforma_guia_acoes").select(COLUNAS);
  if (error) return { disponivel: false, ajustes: [] };
  return { disponivel: true, ajustes: ((data ?? []) as Linha[]).map(ajusteDaLinha) };
}

async function ajustesEmCache(empresaId: string | null): Promise<AjusteDeAcao[]> {
  const agora = Date.now();
  const vigente = (g: Guardado | null | undefined) => (g && agora - g.em <= VALIDADE_MS ? g : null);
  const ler = async (id: string | null) =>
    (await lerAjustes(id).catch(() => ({ ajustes: [] as AjusteDeAcao[] }))).ajustes;
  if (!vigente(doPadrao)) doPadrao = { em: agora, ajustes: await ler(null) };
  if (!empresaId) return doPadrao!.ajustes;
  let g = vigente(dasEmpresas.get(empresaId));
  if (!g) {
    g = { em: agora, ajustes: await ler(empresaId) };
    dasEmpresas.set(empresaId, g);
  }
  return g.ajustes;
}

/**
 * O catálogo EM VIGOR de uma empresa: o de código, com o padrão da agência por cima e, por cima
 * disso, os ajustes só dela. Sem `empresaId`, o padrão. `edicoes` = quantos ajustes entraram na conta.
 */
export async function catalogoDaEmpresa(
  empresaId: string | null,
): Promise<{ catalogo: AcaoDaTrilha[]; edicoes: number }> {
  const padrao = await ajustesEmCache(null);
  const dela = empresaId ? await ajustesEmCache(empresaId) : [];
  const base = padrao.length > 0 ? mesclarCatalogo(ACOES_BASE, padrao) : [...ACOES_BASE];
  const catalogo = dela.length > 0 ? mesclarCatalogo(base, dela) : base;
  return { catalogo, edicoes: padrao.length + dela.length };
}

/**
 * Roda `fn` com o catálogo da empresa em vigor (`ACOES`, `acaoPorId`… respondem por ele, isolado por
 * requisição). Toda rota do Guia que usa a trilha roda o miolo dentro disto.
 */
export async function comCatalogoDaEmpresa<T>(
  empresaId: string | null,
  fn: () => Promise<T>,
): Promise<T> {
  const { catalogo } = await catalogoDaEmpresa(empresaId);
  return armazem.run(catalogo, fn);
}
