/** GET /api/v1/marketing/conteudo/publicar — a fila do que falta postar (manager+). */
import { ok } from "@/lib/api/wrappers";
import { CANAIS, FORMATOS, lerCriativos, type CanalDaPeca } from "@/lib/conteudo/pecas";
import { DIAS_DA_FILA, montarFila, somarDias, type PecaDaFila } from "@/lib/conteudo/publicar";
import { autorizarConteudo, erroDoConteudo, hojeNaEmpresa } from "@/lib/conteudo/servidor";

export const dynamic = "force-dynamic";
const COLUNAS = "id, numero, titulo, status, formato, canais, data_prevista, legenda, criativos";
const MAXIMO = 200;

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  const hoje = await hojeNaEmpresa(a);
  const doStatus = (status: "aprovado" | "no_ar") =>
    a.supabase
      .from("conteudo_pecas")
      .select(COLUNAS)
      .eq("organization_id", a.orgId)
      .eq("status", status)
      .lte("data_prevista", somarDias(hoje, DIAS_DA_FILA))
      .order("data_prevista", { ascending: false })
      .limit(MAXIMO);
  const [aprovadas, noAr] = await Promise.all([
    doStatus("aprovado"),
    // No ar só interessa o recente: o que ficou sem uma rede há muito tempo não é mais tarefa.
    doStatus("no_ar").gte("data_prevista", somarDias(hoje, -DIAS_DA_FILA)),
  ]);
  const erro = aprovadas.error ?? noAr.error;
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar o que falta postar.");
  const linhas = [...(aprovadas.data ?? []), ...(noAr.data ?? [])];
  const ids = linhas.map((l) => l.id as string);

  // À parte: sem a 0731 ou a 0733 a fila abre, só sem os links ou sem a hora.
  const [posts, horas] = ids.length
    ? await Promise.all([
        a.supabase
          .from("conteudo_posts")
          .select("peca_id, canal")
          .eq("organization_id", a.orgId)
          .in("peca_id", ids),
        a.supabase
          .from("conteudo_pecas")
          .select("id, hora_prevista")
          .eq("organization_id", a.orgId)
          .in("id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const horaDe = new Map(
    (horas.data ?? []).map((h) => [h.id as string, h.hora_prevista as string | null]),
  );

  const pecas: PecaDaFila[] = linhas.map((l) => ({
    id: l.id as string,
    numero: Number(l.numero ?? 0),
    titulo: String(l.titulo ?? ""),
    status: l.status as PecaDaFila["status"],
    formato: FORMATOS.find((f) => f === l.formato) ?? null,
    canais: CANAIS.filter((c) => ((l.canais as string[] | null) ?? []).includes(c)),
    data_prevista: l.data_prevista as string,
    hora: horaDe.get(l.id as string)?.slice(0, 5) ?? null,
    legenda: (l.legenda as string | null) || null,
    criativos: lerCriativos(l.criativos),
    postadas: (posts.data ?? [])
      .filter((p) => p.peca_id === l.id)
      .map((p) => p.canal as CanalDaPeca),
  }));
  return ok({ fila: montarFila(pecas, hoje), org_id: a.orgId }, { requestId: a.requestId });
}
