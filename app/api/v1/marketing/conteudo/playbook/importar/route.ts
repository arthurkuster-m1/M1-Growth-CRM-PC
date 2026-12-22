/**
 * POST /api/v1/marketing/conteudo/playbook/importar — grava o que foi achado num texto ou no Playbook
 * antigo (manager+). Só ACRESCENTA: o que já existe, ou já está preenchido, fica como está.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { importacaoSchema, lerPlaybook } from "@/lib/conteudo/playbook";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoCadastro,
  nomesDasLinhas,
  proximaPosicao,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
const chave = (s: string) => s.trim().toLowerCase();

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = importacaoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { linhas, ganchos, formatos, grade, metas } = corpo.data;

  // 1. As linhas, porque ganchos e grade apontam para elas. As citadas por eles entram também.
  const conhecidas = new Map((await nomesDasLinhas(a)).map((l) => [chave(l.nome), l.id]));
  const novas = new Map<string, (typeof linhas)[number]>();
  for (const l of [...linhas, ...[...ganchos, ...grade].map((x) => ({ nome: x.linha.trim() }))]) {
    const k = chave(l.nome);
    if (k && !conhecidas.has(k) && !novas.has(k)) novas.set(k, l);
  }
  if (novas.size > 0) {
    const base = await proximaPosicao(a, "conteudo_linhas");
    const { data, error } = await a.supabase
      .from("conteudo_linhas")
      .insert(
        [...novas.values()].map((l, i) => ({
          nome: l.nome,
          atributo: l.atributo ?? null,
          objetivo: l.objetivo ?? null,
          formatos: l.formatos ?? [],
          observacao: l.observacao ?? null,
          organization_id: a.orgId,
          position: base + i,
        })),
      )
      .select("id, nome");
    if (error) return erroDoCadastro(a, error);
    for (const l of data ?? []) conhecidas.set(chave(l.nome), l.id);
  }
  const idDaLinha = (nome: string) => conhecidas.get(chave(nome)) ?? null;

  // 2. Os ganchos que ainda não estão no banco.
  const { data: atuais, error: erroDosAtuais } = await a.supabase
    .from("conteudo_ganchos")
    .select("texto")
    .eq("organization_id", a.orgId)
    .limit(1000);
  if (erroDosAtuais) return erroDoCadastro(a, erroDosAtuais);
  const vistos = new Set((atuais ?? []).map((g) => chave(g.texto)));
  const entram = ganchos.filter((g) => {
    const k = chave(g.texto);
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  if (entram.length > 0) {
    const base = await proximaPosicao(a, "conteudo_ganchos");
    const { error } = await a.supabase.from("conteudo_ganchos").insert(
      entram.map((g, i) => ({
        texto: g.texto,
        tipo: g.tipo ?? null,
        situacao: g.situacao ?? "para_testar",
        linha_id: idDaLinha(g.linha),
        resultado: g.resultado ?? null,
        link: g.link ?? null,
        observacao: g.observacao ?? null,
        organization_id: a.orgId,
        created_by: a.userId,
        position: base + i,
      })),
    );
    if (error) return erroDoCadastro(a, error);
  }

  // 3. Formatos, metas e grade: só o que ainda está em branco.
  const { data: linha, error: erroDoPlaybook } = await a.supabase
    .from("conteudo_playbook")
    .select("visivel, formatos, grade, metas")
    .eq("organization_id", a.orgId)
    .maybeSingle();
  if (erroDoPlaybook) return erroDoCadastro(a, erroDoPlaybook);
  const atual = lerPlaybook(linha);
  const { error } = await a.supabase.from("conteudo_playbook").upsert(
    {
      organization_id: a.orgId,
      formatos: { ...formatos, ...atual.formatos },
      metas: { ...metas, ...atual.metas },
      grade:
        atual.grade.length > 0
          ? atual.grade
          : grade.map(({ linha: nome, ...item }) => ({
              ...item,
              id: randomUUID(),
              linha_id: idDaLinha(nome),
            })),
    },
    { onConflict: "organization_id" },
  );
  if (error) return erroDoCadastro(a, error);

  const resumo = { linhas: novas.size, ganchos: entram.length };
  await audit({
    action: "conteudo_playbook.imported",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_playbook",
    resourceId: a.orgId,
    metadata: resumo,
    requestId: a.requestId,
  });
  return ok(resumo, { requestId: a.requestId });
}
