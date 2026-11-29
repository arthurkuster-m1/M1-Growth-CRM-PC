/**
 * O catálogo do Guia no servidor: lê as edições da agência (`plataforma_guia_acoes`, valem para a
 * instalação inteira), põe o catálogo mesclado em vigor (`aplicarCatalogo`) e guarda em memória por
 * poucos segundos. Falha de leitura NUNCA derruba o Guia: volta ao catálogo em código.
 */
import { createAdminClient } from "@/lib/supabase/admin";

import { mesclarCatalogo, type AjusteDeAcao } from "./catalogo-editavel";
import {
  ACOES_BASE,
  aplicarCatalogo,
  restaurarCatalogoBase,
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

let guardado: { em: number; ajustes: AjusteDeAcao[] } | null = null;

/** Esquece o que está em memória (depois de a agência salvar, a próxima leitura é do banco). */
export const esquecerCatalogoGuardado = (): void => {
  guardado = null;
};

/** As edições da agência. `disponivel: false` quando falta a migration 0716. */
export async function lerAjustes(): Promise<{ disponivel: boolean; ajustes: AjusteDeAcao[] }> {
  const { data, error } = await createAdminClient().from("plataforma_guia_acoes").select(COLUNAS);
  if (error) return { disponivel: false, ajustes: [] };
  return { disponivel: true, ajustes: ((data ?? []) as Linha[]).map(ajusteDaLinha) };
}

/**
 * Põe em vigor o catálogo da instalação (o de código com as edições). Devolve quantas edições há.
 * É o que toda rota do Guia chama antes de usar a trilha.
 */
export async function garantirCatalogo(): Promise<number> {
  const agora = Date.now();
  if (!guardado || agora - guardado.em > VALIDADE_MS) {
    const { ajustes } = await lerAjustes().catch(() => ({ ajustes: [] as AjusteDeAcao[] }));
    guardado = { em: agora, ajustes };
  }
  if (guardado.ajustes.length === 0) restaurarCatalogoBase();
  else aplicarCatalogo(mesclarCatalogo(ACOES_BASE, guardado.ajustes));
  return guardado.ajustes.length;
}
