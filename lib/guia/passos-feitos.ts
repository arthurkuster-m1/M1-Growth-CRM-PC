/** Os passos do Guia que o app já lê como FEITOS (página publicada, conexão feita…), para a empresa. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { coletarSinais } from "./coletar-sinais";
import { diagnosticar } from "./diagnostico";
import { lerGuardado } from "./guardado";
import { perfilParaDiagnostico } from "./perfil";

export async function lerPassosFeitos(
  supabase: SupabaseClient,
  orgId: string,
): Promise<ReadonlySet<string>> {
  const [guardado, sinais] = await Promise.all([
    lerGuardado(supabase, orgId),
    coletarSinais(supabase, orgId),
  ]);
  const d = diagnosticar({
    perfil: guardado.perfil ? perfilParaDiagnostico(guardado.perfil) : null,
    sinais,
    manuais: guardado.manuais,
    tarefas: guardado.tarefas,
    agora: new Date(),
  });
  return new Set(d.passos.filter((p) => p.estado === "feito").map((p) => p.id));
}
