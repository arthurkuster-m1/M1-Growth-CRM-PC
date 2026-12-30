/**
 * POST /api/v1/clientes/importar/atualizar — ATUALIZA, em massa, leads que já estão no CRM. A
 * tabela traz a coluna que acha o lead (telefone, e-mail ou nome) e as colunas a mudar. Com
 * `simular`, só diz o que mudaria em cada linha. Quem não é encontrado fica de fora: aqui nunca
 * nasce lead novo. Atendente em diante.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { phoneLookupVariants } from "@/lib/channels/phone-variants";
import { avisarTagNova } from "@/lib/contacts/avisar-tag-nova";
import { CSV_MAX_DATA_ROWS } from "@/lib/contacts/csv";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { emitLeadActivity } from "@/lib/leads/activity-emitter";
import { moverLeadParaEtapa } from "@/lib/leads/appointment-stage-move";
import {
  planejarAtualizacao,
  type ContatoParaAtualizar,
  type NegocioParaAtualizar,
  type PlanoDaAtualizacao,
} from "@/lib/leads/atualizar-leads";
import type { SituacaoDaLinha } from "@/lib/leads/conferencia-da-importacao";
import { planejarOrigem, semAcento, type CatalogoDeOrigem } from "@/lib/leads/origem-da-importacao";
import { lerLinhasDeClientes, type LinhaDeCliente } from "@/lib/leads/planilha-de-clientes";
import { etapaEmAndamento, type EtapaDoCaminho } from "@/lib/leads/proxima-etapa";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const corpoSchema = z.object({
  celulas: z
    .array(z.array(z.string().max(4000)).max(80))
    .min(1)
    .max(CSV_MAX_DATA_ROWS + 1),
  referencia: z.enum(["telefone", "email", "titulo"]),
  preenchidos: z.enum(["trocar", "manter"]).default("trocar"),
  /** Só mexe no negócio deste funil; vazio = o negócio aberto mais recente. */
  pipeline_id: z.string().uuid().nullable().optional(),
  simular: z.boolean().default(false),
});

const COLUNAS_DO_CONTATO =
  "id, name, email, phone_number, email_normalized, tags, custom_fields, birthdate, source_metadata";
type Contato = ContatoParaAtualizar & { email_normalized: string | null };
type Negocio = Omit<NegocioParaAtualizar, "temProdutos"> & {
  contact_id: string;
  status: string;
  custom_fields: Record<string, unknown> | null;
  won_reason: string | null;
};

const em = <T>(lista: readonly T[], n: number): T[][] => {
  const partes: T[][] = [];
  for (let i = 0; i < lista.length; i += n) partes.push(lista.slice(i, i + n));
  return partes;
};
/** O nome vira um padrão de busca: o que tem significado no filtro (ou acento) casa com qualquer letra. */
const padraoDoNome = (nome: string) => nome.replace(/[^\p{ASCII}]|[%_*"\\,()]/gu, "_");

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const requestId = randomUUID();
  const authz = await requireRole("agent", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);
  const orgId = authz.org.orgId;

  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", t("Dados inválidos."), 422, { requestId });
  const { celulas, referencia, preenchidos, simular } = corpo.data;
  if (celulas.length < 2) return ok({ linhas: [], atualizados: 0 }, { requestId });

  const lido = lerLinhasDeClientes(celulas, t, referencia);
  if ("erro" in lido) return fail("validation_failed", lido.erro, 422, { requestId });
  const supabase = await createClient();

  // ---- Quem são: pela referência, e também os donos dos telefones e e-mails novos ----
  const contatos = new Map<string, Contato>();
  let falhouAoLer = false;
  const guardar = ({ data, error }: { data: unknown; error: unknown }) => {
    if (error) falhouAoLer = true;
    for (const c of (data ?? []) as Contato[]) contatos.set(c.id, c);
  };
  const buscar = () =>
    supabase
      .from("contacts")
      .select(COLUNAS_DO_CONTATO)
      .eq("organization_id", orgId)
      .is("is_merged_into", null);
  const telefones = [
    ...new Set(lido.linhas.flatMap((l) => (l.telefone ? phoneLookupVariants(l.telefone) : []))),
  ];
  const emails = [...new Set(lido.linhas.flatMap((l) => (l.email ? [l.email.toLowerCase()] : [])))];
  const nomes =
    referencia === "titulo" ? [...new Set(lido.linhas.map((l) => padraoDoNome(l.nome)))] : [];
  await Promise.all([
    ...em(telefones, 150).map(async (x) => guardar(await buscar().in("phone_number", x))),
    ...em(emails, 150).map(async (x) => guardar(await buscar().in("email_normalized", x))),
    ...em(nomes, 40).map(async (x) =>
      guardar(await buscar().or(x.map((n) => `name.ilike."${n}"`).join(","))),
    ),
  ]);

  const porTelefone = new Map<string, Contato>();
  const porEmail = new Map<string, Contato>();
  const porNome = new Map<string, Contato[]>();
  for (const c of contatos.values()) {
    if (c.phone_number) porTelefone.set(c.phone_number, c);
    if (c.email_normalized) porEmail.set(c.email_normalized, c);
    if (c.name) porNome.set(semAcento(c.name), [...(porNome.get(semAcento(c.name)) ?? []), c]);
  }
  const doTelefone = (tel: string | null) =>
    tel
      ? phoneLookupVariants(tel)
          .map((v) => porTelefone.get(v))
          .find(Boolean)
      : undefined;
  const doEmail = (e: string | null) => (e ? porEmail.get(e.toLowerCase()) : undefined);
  const achar = (l: LinhaDeCliente): Contato[] => {
    if (referencia === "titulo") return porNome.get(semAcento(l.nome)) ?? [];
    const c = referencia === "telefone" ? doTelefone(l.telefone) : doEmail(l.email);
    return c ? [c] : [];
  };

  // ---- O negócio aberto de cada um, as etapas e a origem ----
  const idsDosAchados = [...new Set(lido.linhas.flatMap((l) => achar(l).map((c) => c.id)))];
  const negocioDe = new Map<string, Negocio>();
  await Promise.all(
    em(idsDosAchados, 150).map(async (parte) => {
      let q = supabase
        .from("crm_leads")
        .select(
          "id, contact_id, pipeline_id, stage_id, status, value_cents, expected_close_date, notes, source, source_metadata, demand_campaign_id, demand_creative_id, demand_landing_page_id, created_at, custom_fields, won_reason",
        )
        .eq("organization_id", orgId)
        .eq("status", "open")
        .in("contact_id", parte)
        .order("created_at", { ascending: false });
      if (corpo.data.pipeline_id) q = q.eq("pipeline_id", corpo.data.pipeline_id);
      const { data, error } = await q;
      if (error) falhouAoLer = true;
      for (const n of (data ?? []) as Negocio[])
        if (!negocioDe.has(n.contact_id)) negocioDe.set(n.contact_id, n);
    }),
  );
  const comProdutos = new Set<string>();
  const [etapasRows, campanhas, criativos, paginas] = await Promise.all([
    supabase
      .from("crm_stages")
      .select("id, name, pipeline_id, position, is_won, is_lost, qualification")
      .eq("organization_id", orgId)
      .eq("is_archived", false),
    supabase.from("demand_campaigns").select("id, name").eq("organization_id", orgId).limit(500),
    supabase
      .from("demand_campaign_creatives")
      .select("id, name, campaign_id")
      .eq("organization_id", orgId)
      .limit(3000),
    supabase
      .from("demand_campaign_landing_pages")
      .select("id, name, url, campaign_id")
      .eq("organization_id", orgId)
      .limit(2000),
    ...em(
      [...negocioDe.values()].map((n) => n.id),
      150,
    ).map(async (parte) => {
      const { data, error } = await supabase
        .from("crm_sale_items")
        .select("lead_id")
        .eq("organization_id", orgId)
        .in("lead_id", parte);
      if (error) falhouAoLer = true;
      for (const i of data ?? []) comProdutos.add(i.lead_id as string);
    }),
  ]);
  // Sem ler tudo, "não encontrado" poderia ser mentira: melhor parar aqui.
  if (falhouAoLer || etapasRows.error) {
    return fail("internal_error", t("Não consegui procurar os leads. Tente de novo."), 500, {
      requestId,
    });
  }
  const etapas = (etapasRows.data ?? []) as EtapaDoCaminho[];
  const catalogo: CatalogoDeOrigem = {
    campanhas: (campanhas.data ?? []) as CatalogoDeOrigem["campanhas"],
    criativos: (criativos.data ?? []) as CatalogoDeOrigem["criativos"],
    paginas: (paginas.data ?? []) as CatalogoDeOrigem["paginas"],
  };

  // ---- O que muda em cada linha ----
  const situacoes: SituacaoDaLinha[] = [];
  const avisosDaLeitura = new Map<number, string[]>();
  const entram = new Set(lido.linhas.map((l) => l.linha));
  for (const e of lido.erros) {
    if (entram.has(e.linha))
      avisosDaLeitura.set(e.linha, [...(avisosDaLeitura.get(e.linha) ?? []), e.motivo]);
    else situacoes.push({ linha: e.linha, tom: "erro", texto: e.motivo });
  }
  const aFazer: Array<{
    linha: number;
    contato: Contato;
    negocio: Negocio | null;
    plano: PlanoDaAtualizacao;
  }> = [];
  const vistos = new Map<string, number>();
  for (const l of lido.linhas) {
    const achados = achar(l);
    const contato = achados[0];
    const fora = (texto: string) => situacoes.push({ linha: l.linha, tom: "aviso", texto });
    if (!contato) {
      fora(t("Não encontrado no CRM: fica de fora"));
      continue;
    }
    if (achados.length > 1) {
      fora(
        `Há ${achados.length} leads com este nome: use o telefone ou o e-mail para achar o certo`,
      );
      continue;
    }
    const anterior = vistos.get(contato.id);
    if (anterior) {
      fora(`Mesmo lead da linha ${anterior - 1}: vale a primeira, esta fica de fora`);
      continue;
    }
    vistos.set(contato.id, l.linha);
    const negocio = negocioDe.get(contato.id) ?? null;
    const donoDoTelefone = doTelefone(l.telefone);
    const donoDoEmail = doEmail(l.email);
    const plano = planejarAtualizacao({
      linha: l,
      contato,
      negocio: negocio ? { ...negocio, temProdutos: comProdutos.has(negocio.id) } : null,
      etapas: etapas
        .filter((e) => e.pipeline_id === negocio?.pipeline_id)
        .map((e) => ({ id: e.id, name: e.name, emAndamento: etapaEmAndamento(e) })),
      preenchidos,
      jaEDeOutro: {
        telefone: donoDoTelefone !== undefined && donoDoTelefone.id !== contato.id,
        email: donoDoEmail !== undefined && donoDoEmail.id !== contato.id,
      },
      origem: planejarOrigem(l, catalogo),
    });
    const avisos = [...(avisosDaLeitura.get(l.linha) ?? []), ...plano.avisos];
    const quem = contato.name ?? contato.phone_number ?? contato.email ?? t("Lead");
    const oQue =
      plano.mudancas.length > 0
        ? `${t("muda")} ${plano.mudancas.join(", ")}`
        : t("nada muda, já está igual");
    situacoes.push({
      linha: l.linha,
      tom: avisos.length > 0 ? "aviso" : plano.mudancas.length > 0 ? "ok" : "info",
      texto: [`${quem}: ${oQue}`, ...avisos].join(" · "),
      contato: "existente",
      mudancas: plano.mudancas.length,
    });
    if (plano.mudancas.length > 0) aFazer.push({ linha: l.linha, contato, negocio, plano });
  }
  situacoes.sort((a, b) => a.linha - b.linha);
  if (simular) return ok({ linhas: situacoes, atualizados: 0 }, { requestId });
  if (situacoes.some((s) => s.tom === "erro")) {
    return fail("validation_failed", t("Corrija as linhas com erro antes de atualizar."), 422, {
      requestId,
    });
  }

  // ---- Grava ----
  const admin = createAdminClient();
  const problemas: Array<{ linha: number; motivo: string }> = [];
  let atualizados = 0;
  const gravar = async ({ linha, contato, negocio, plano }: (typeof aFazer)[number]) => {
    const recusas: string[] = [];
    let gravou = false;
    if (Object.keys(plano.contato).length > 0) {
      const { data, error } = await supabase
        .from("contacts")
        .update(plano.contato)
        .eq("id", contato.id)
        .eq("organization_id", orgId)
        .select("id")
        .maybeSingle();
      if (error || !data) {
        recusas.push(
          error?.code === "23505"
            ? t("o telefone ou o e-mail já é de outro lead")
            : t("o cadastro não pôde ser atualizado"),
        );
      } else {
        gravou = true;
        if (plano.tagsDepois) {
          await avisarTagNova(admin, {
            organizationId: orgId,
            contactId: contato.id,
            antes: contato.tags ?? [],
            depois: plano.tagsDepois,
            requestId,
          });
        }
      }
    }
    if (negocio && Object.keys(plano.negocio).length > 0) {
      const { data, error } = await supabase
        .from("crm_leads")
        .update(plano.negocio)
        .eq("id", negocio.id)
        .eq("organization_id", orgId)
        .select("id")
        .maybeSingle();
      if (error || !data) recusas.push(t("o negócio não pôde ser atualizado"));
      else gravou = true;
    }
    if (negocio && plano.etapaId) {
      const alvo = etapas.find((e) => e.id === plano.etapaId)!;
      const r = await moverLeadParaEtapa(admin, {
        organizationId: orgId,
        leadRow: negocio as Parameters<typeof moverLeadParaEtapa>[1]["leadRow"],
        etapaRow: alvo as Parameters<typeof moverLeadParaEtapa>[1]["etapaRow"],
        origem: { name: etapas.find((e) => e.id === negocio.stage_id)?.name ?? "" },
        motivoDoMovimento: "planilha:atualizacao",
        sourceModule: "crm",
        actorId: "planilha",
        actorUserId: authz.user.id,
      });
      if (r.moveu) gravou = true;
      else recusas.push(r.detalhe ?? t("a etapa não pôde ser trocada"));
    }
    if (gravou) {
      atualizados += 1;
      if (negocio) {
        // Só o nome dos campos: o histórico não leva o dado da pessoa.
        const campos = [...new Set(plano.mudancas.map((m) => m.split(":")[0]!))];
        await emitLeadActivity(supabase, {
          organizationId: orgId,
          leadId: negocio.id,
          contactId: contato.id,
          type: "lead_edited",
          sourceModule: "crm",
          sourceId: negocio.id,
          actor: { type: "user", id: authz.user.id },
          reason: `Atualizado pela planilha: ${campos.join(", ")}`.slice(0, 500),
          payload: { planilha: true, campos },
        });
      }
    }
    if (recusas.length > 0) problemas.push({ linha, motivo: recusas.join(" · ") });
  };
  for (const parte of em(aFazer, 10)) {
    await Promise.all(
      parte.map((x) =>
        gravar(x).catch(() => {
          problemas.push({ linha: x.linha, motivo: t("linha recusada pelo banco") });
        }),
      ),
    );
  }
  void audit({
    organizationId: orgId,
    actorUserId: authz.user.id,
    action: "lead.imported",
    resourceType: "contacts",
    requestId,
    metadata: {
      atualizacao: true,
      referencia,
      total_linhas: lido.linhas.length,
      contatos_atualizados: atualizados,
      recusadas: problemas.length,
    },
  });
  problemas.sort((a, b) => a.linha - b.linha);
  return ok({ linhas: situacoes, atualizados, problemas }, { requestId });
}
