import { requireSupportWrite } from "@/lib/impersonate/support";
/**
 * TIPOS DE AGENDAMENTO — criar, alterar e desativar pela API.
 *
 * ─── O buraco que esta rota fecha ────────────────────────────────────────
 *
 * A tabela `calendar_event_types` tem dez categorias no CHECK
 * (`consulta`, `procedimento`, `retorno`, `visita`, `vistoria`, `reuniao`,
 * `call`, `orcamento`, `demonstracao`, `outro`), duração, buffers, antecedência
 * mínima, janela de agendamento e local — e **não havia como criar ou editar um
 * tipo por lugar nenhum**: nem rota, nem tela. Uma organização recebia três
 * tipos semeados e ficava com eles para sempre.
 *
 * ─── O DELETE daqui DESATIVA ─────────────────────────────────────────────
 *
 * Ele grava `is_active = false`: some da tela de marcar, continua na configuração e
 * volta por `tipos/reativar`. Excluir de vez é `POST /api/v1/agenda/tipos/excluir`,
 * que guarda o histórico quando ele existe.
 *
 * ─── E a volta mora AO LADO, não aqui ────────────────────────────────────
 *
 * Reativar é `POST /api/v1/agenda/tipos/reativar`. `is_active` está fora de
 * `camposDoTipo` DE PROPÓSITO: aceitá-lo no PATCH deixaria o mesmo pedido que
 * muda a duração poder desligar o tipo, e a trilha registraria a religada como
 * `agenda.tipo_alterado { campos: ["is_active"] }` — indistinguível de uma
 * alteração de campo qualquer.
 *
 * ⚠️ Essa exclusão é silenciosa e já custou: Zod DESCARTA chave desconhecida sem
 * dizer nada, então o botão "Reativar" da tela mandou `is_active` para cá
 * durante toda a vida dele e recebeu 422 "Nenhum campo para alterar." — uma
 * recusa que não nomeia o que foi descartado. Quem vigia a travessia hoje é
 * `tests/unit/agenda-reativar-tipo.test.ts`.
 *
 * Auth: sessão de navegador OU Bearer `dsk_...` (api_tokens) via
 * `lib/api/auth-dual.ts` — a mesma dualidade das demais rotas de configuração
 * que aceitam token. No ramo do token, a org sai da linha do token.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { resolveAuthDual, tetoDeEscritaDoToken } from "@/lib/api/auth-dual";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  comEventoDoTipo,
  eventoDoTipoSchema,
  lerEventoDoTipo,
  type PeriodoDoEvento,
} from "@/lib/agenda/evento-do-tipo";
import {
  comHorariosDoTipo,
  horariosDoTipoSchema,
  lerHorariosDoTipo,
} from "@/lib/agenda/horarios-do-tipo";
import { campanhaDeCadaTipo, colunaNaoExiste } from "@/lib/agenda/campanha-do-tipo";
import { camposDoLembrete, lerMensagens } from "@/lib/agenda/mensagens";
import { PADRAO_DE_EXCLUIDO } from "@/lib/agenda/tipo-excluido";
import { trocarSettings } from "@/lib/organizacao/trocar-settings";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { listaTiposDeAtendimento } from "@/lib/agenda/consulta";
import { TETO_DE_LEMBRETES_EXTRAS } from "@/lib/agenda/lembretes";
import { traduzir } from "@/lib/i18n/dicionario";
import type { ScheduleWindow } from "@/lib/schemas/routing";

export const dynamic = "force-dynamic";

/** As dez do CHECK da tabela. Fora daqui o Postgres recusa — melhor recusar antes. */
const CATEGORIAS = [
  "consulta",
  "procedimento",
  "retorno",
  "visita",
  "vistoria",
  "reuniao",
  "call",
  "orcamento",
  "demonstracao",
  "outro",
] as const;

const LOCAIS = ["in_person", "phone", "whatsapp", "video_link", "google_meet"] as const;

/**
 * Os limites são os MESMOS do CHECK do banco, e isso é deliberado.
 *
 * Zod aqui não substitui a constraint: ela é a verdade e continua valendo para
 * quem escrever por SQL. O que a validação faz é transformar um 500 de constraint
 * — que aparece como "erro interno" para quem está usando — numa recusa 422 que
 * diz o que está fora.
 */
const camposDoTipo = {
  name: z.string().trim().min(2).max(80),
  category: z.enum(CATEGORIAS),
  duration_minutes: z.number().int().min(5).max(1440),
  location_kind: z.enum(LOCAIS),
  description: z.string().trim().max(500).nullish(),
  location_details: z.string().trim().max(300).nullish(),
  default_owner_user_id: z.string().uuid().nullish(),
  requires_confirmation: z.boolean().optional(),
  buffer_before_minutes: z.number().int().min(0).max(720).optional(),
  buffer_after_minutes: z.number().int().min(0).max(720).optional(),
  minimum_notice_minutes: z.number().int().min(0).max(43_200).optional(),
  booking_window_days: z.number().int().min(1).max(365).optional(),
  /**
   * O LEMBRETE — os dois campos que o cron `agenda-reminder` lê e que ninguém
   * conseguia escrever.
   *
   * A 0177 criou as colunas, a 0194 as pôs em `default false` deixando escrito
   * que ligar por padrão "fica com o dono do produto NO DIA em que o disparador
   * nascer", e o `99c33257` fez o disparador nascer. Faltava a outra metade do
   * par: `reminder_enabled` não estava em schema nenhum aqui nem na tela, então
   * a rodada do cron devolvia zero linhas em TODA instalação — capacidade que
   * existe e não tem como ser usada (invariante 6 do Sistema Vivo).
   *
   * **Continua nascendo desligado.** Não há `.default(true)`: quem não manda o
   * campo não liga nada, e o default da coluna segue sendo `false`. Mandar
   * mensagem para o telefone de um cliente é irreversível.
   */
  reminder_enabled: z.boolean().optional(),
  /**
   * ⚠️ ESTA FAIXA É MAIS ESTREITA QUE O CHECK DO BANCO, E ISSO CONTRARIA O
   * PARÁGRAFO ACIMA DE PROPÓSITO.
   *
   * A coluna aceita `between 0 and 43200`, e os campos vizinhos copiam o CHECK
   * porque lá a borda do banco É a borda do sentido: `buffer_after_minutes = 0`
   * é "sem folga", uma configuração legítima. Aqui as duas bordas do CHECK
   * produzem lembrete que não lembra:
   *
   * - **0 min** nunca sai. `estaNaHora` recusa `comeca <= agora`, então um
   *   lembrete marcado para o próprio instante do compromisso é descartado em
   *   toda rodada até a linha sair da varredura. O piso é 15 min porque o cron
   *   roda a cada 5: abaixo de três ciclos, uma rodada atrasada come a
   *   antecedência inteira e o aviso chega depois de a pessoa já ter saído.
   * - **43200 min (30 dias)** não é lembrete, é convite. O teto é 10080 (7
   *   dias), que cobre o "semana que vem" de clínica e imobiliária.
   *
   * A borda continua sendo do banco para quem escreve por SQL — aqui a recusa é
   * só antes, com nome. Uma linha semeada fora desta faixa (só por SQL direto;
   * o default da 0177 é 1440) segue valendo no banco e o cron a respeita: o que
   * ela perde é poder ser reenviada por esta rota sem entrar na faixa.
   */
  /**
   * O PREÇO PADRÃO do serviço, em centavos.
   *
   * Opcional e sem default: nem todo negócio tem preço fixo, e obrigar um número
   * faria quem cobra por hora inventar um. Vazio significa "digite na hora".
   *
   * É semente do item da comanda, nunca o preço dele — o item congela o seu.
   */
  default_price_cents: z.number().int().min(0).max(100_000_000).nullish(),
  reminder_minutes_before: z
    .number()
    .int()
    .min(15, { message: "O lembrete precisa sair pelo menos 15 minutos antes do compromisso." })
    .max(10_080, { message: "O lembrete não pode sair mais de 7 dias (10080 minutos) antes." })
    .optional(),
  /**
   * Os degraus ADICIONAIS — o "e de novo três horas antes" que faltava.
   *
   * `reminder_minutes_before` continua sendo o degrau principal; estes somam a
   * ele. Vazio é o comportamento anterior, um lembrete só, e por isso o campo
   * não tem `.default()`: quem não manda não ganha aviso nenhum a mais.
   *
   * O teto é o mesmo do CHECK (`fn_degraus_de_lembrete_validos`): guarda contra
   * laço de formulário, não contra a operação. Quem decide quantos avisos o
   * cliente recebe é quem edita o tipo.
   */
  reminder_extra_offsets_minutes: z
    .array(
      z
        .number()
        .int()
        .min(15, { message: "O lembrete precisa sair pelo menos 15 minutos antes do compromisso." })
        .max(10_080, { message: "O lembrete não pode sair mais de 7 dias (10080 minutos) antes." }),
    )
    .max(TETO_DE_LEMBRETES_EXTRAS, {
      message: `No máximo ${TETO_DE_LEMBRETES_EXTRAS} lembretes adicionais por tipo.`,
    })
    // Duplicata não é erro de quem preenche, é ruído: dois degraus iguais
    // produziriam o mesmo aviso duas vezes se algum dia alguém lesse a lista
    // sem deduplicar. Some aqui, uma vez, em vez de virar guarda em cada leitor.
    .transform((v) => [...new Set(v)].sort((a, b) => b - a))
    .optional(),
  /** Os dias e horários em que ESTE tipo é oferecido. `null` = o horário inteiro de quem atende. */
  horarios: horariosDoTipoSchema.optional(),
  /** Os dias em que ele acontece, quando é um EVENTO. `null` = toda semana. */
  evento: eventoDoTipoSchema.optional(),
  /** A campanha que recebe os agendamentos deste tipo. `null` = nenhuma. */
  demand_campaign_id: z.string().uuid().nullable().optional(),
};

const criarSchema = z.object(camposDoTipo);
// `.partial()` em vez de repetir os doze campos como opcionais: repetir criaria
// duas listas para manter em sincronia, e a segunda envelhece calada.
const alterarSchema = criarSchema.partial().extend({
  id: z.string().uuid(),
  /**
   * O TEXTO que o cron manda. Vazio/nulo = a frase padrão. Distinto de
   * `reminder_template_name` (nome do template no provedor oficial).
   *
   * Mora só no PATCH de propósito: o tipo nasce com a frase de fábrica, e
   * quem quer outra escreve depois. No POST, o campo nem entra — senão um
   * `""` no nascimento gravaria nulo por cima do default, e a ausência no
   * formulário de criação deixaria de ser ausência.
   *
   * Transforma string em branco em `null` para o PATCH poder VOLTAR ao padrão
   * sem um campo-sentinela: quem apaga o textarea está pedindo o texto de
   * fábrica, não uma mensagem vazia no WhatsApp.
   */
  reminder_body: z
    .string()
    .max(1000, { message: "A mensagem do lembrete cabe em 1000 caracteres." })
    .nullish()
    .transform((v) => (v == null ? v : v.trim() === "" ? null : v.trim())),
  /**
   * Texto de cada extra. Chave = minutos antes. String em branco some do mapa
   * (cai na frase de fábrica). Mora só no PATCH pelo mesmo motivo de
   * `reminder_body`: o tipo nasce sem texto próprio.
   */
  reminder_bodies: z
    .record(
      z.string().regex(/^\d+$/),
      z.string().max(1000, { message: "A mensagem do lembrete cabe em 1000 caracteres." }),
    )
    .optional()
    .transform((v) => {
      if (!v) return v;
      const out: Record<string, string> = {};
      for (const [k, corpo] of Object.entries(v)) {
        const t = corpo.trim();
        if (t) out[k] = t;
      }
      return out;
    }),
});
const desativarSchema = z.object({ id: z.string().uuid() });

/**
 * O slug sai do NOME, e é estável depois de criado.
 *
 * A ferramenta MCP aceita `event_type_slug`, então o slug é endereço público: se
 * ele mudasse ao renomear o tipo, todo playbook e toda automação que o citam
 * parariam de achar — em silêncio, porque a busca por slug devolve "não existe"
 * e não "mudou de nome". Por isso o PATCH nunca o toca.
 */
function slugDe(nome: string): string {
  return (
    nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "tipo"
  );
}

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await resolveAuthDual(req, {
    requestId,
    resource: "calendar_event_types",
    role: "viewer",
    scope: "mcp:read",
  });
  if (!authz.ok) return authz.response;

  // A MESMA coleta que a ferramenta MCP usa. Esta query era inline aqui, e havia
  // outras três iguais no repo — a tela e a IA respondendo por recortes
  // diferentes sobre o que a organização atende. Ver `listaTiposDeAtendimento`.
  //
  // `incluirInativos: true` porque quem chama esta rota administra o cadastro:
  // esconder o tipo desativado tiraria dele a única porta para reativá-lo.
  const admin = createAdminClient();
  const [r, empresa, campanhas] = await Promise.all([
    listaTiposDeAtendimento(admin, authz.organizationId, { incluirInativos: true }),
    admin.from("organizations").select("settings").eq("id", authz.organizationId).maybeSingle(),
    campanhaDeCadaTipo(admin, authz.organizationId),
  ]);
  if (!r.ok) return fail("internal_error", r.motivoParaOperador, 500, { requestId });
  // Mostrar "sem limite" por falha de leitura faria a próxima gravação apagar o limite.
  if (empresa.error) return fail("internal_error", empresa.error.message, 500, { requestId });
  // O wire desta rota é snake_case e a tela já o consome assim; o coletor fala a
  // língua do domínio. A tradução é aqui, na borda, e não no coletor — que
  // também serve a IA, cujo vocabulário é outro.
  return ok(
    r.tipos.map((t) => ({
      id: t.id,
      name: t.nome,
      slug: t.slug,
      description: t.descricao,
      category: t.categoria,
      duration_minutes: t.duracaoMin,
      location_kind: t.localKind,
      location_details: t.localDetalhes,
      default_owner_user_id: t.donoPadraoId,
      requires_confirmation: t.precisaConfirmacao,
      is_active: t.ativo,
      buffer_before_minutes: t.bufferAntesMin,
      buffer_after_minutes: t.bufferDepoisMin,
      minimum_notice_minutes: t.antecedenciaMinimaMin,
      booking_window_days: t.janelaDeAgendamentoDias,
      // Sem estes dois, quem chama a rota não tem como SABER se o lembrete está
      // ligado — só como pedir que ligue. Um PATCH cego sobre um estado que a
      // leitura não conta é o mesmo controle decorativo, do outro lado.
      reminder_enabled: t.lembreteLigado,
      reminder_minutes_before: t.lembreteAntecedenciaMin,
      reminder_extra_offsets_minutes: t.lembreteDegrausExtras,
      reminder_body: t.lembreteMensagem,
      reminder_bodies: t.lembreteMensagens,
      default_price_cents: t.precoPadraoCents,
      horarios: lerHorariosDoTipo(empresa.data?.settings, t.id),
      evento: lerEventoDoTipo(empresa.data?.settings, t.id),
      demand_campaign_id: campanhas.get(t.id) ?? null,
    })),
    { requestId },
  );
}

const SEM_HORARIOS = "O tipo foi salvo, mas os dias e horários dele não. Salve de novo.";

interface QuandoAcontece {
  horarios?: ScheduleWindow[] | null;
  evento?: PeriodoDoEvento[] | null;
}

/** Horário próprio e dias do evento, numa gravação só: duas seguidas poderiam apagar uma à outra. */
async function gravarQuandoAcontece(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  tipoId: string,
  { horarios, evento }: QuandoAcontece,
): Promise<boolean> {
  if (horarios === undefined && evento === undefined) return true;
  return trocarSettings(admin, orgId, (s) => {
    let novo: unknown = s;
    if (horarios !== undefined) novo = comHorariosDoTipo(novo, tipoId, horarios);
    if (evento !== undefined) novo = comEventoDoTipo(novo, tipoId, evento);
    return novo as Record<string, unknown>;
  });
}

type RecusaDaCampanha = { codigo: string; http: number; mensagem: string };

/**
 * Liga o tipo à campanha (a do gatilho da 0753, que carimba os compromissos). Em gravação própria: sem
 * a migration a coluna não existe, e isso não pode impedir de salvar o resto do tipo.
 */
async function ligarACampanha(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  tipoId: string,
  campanhaId: string | null | undefined,
): Promise<RecusaDaCampanha | null> {
  if (campanhaId === undefined) return null;
  const { error } = await admin
    .from("calendar_event_types")
    .update({ demand_campaign_id: campanhaId })
    .eq("organization_id", orgId)
    .eq("id", tipoId);
  if (!error) return null;
  if (colunaNaoExiste(error.code))
    return campanhaId === null
      ? null
      : {
          codigo: "migration_pendente",
          http: 409,
          mensagem:
            "O tipo foi salvo, mas a campanha não: falta atualizar o banco de dados (migration 0753).",
        };
  return {
    codigo: "internal_error",
    http: 500,
    mensagem: "O tipo foi salvo, mas a campanha dele não. Salve de novo.",
  };
}

/** A campanha escolhida é desta empresa? O id vem do navegador. */
async function campanhaEhDaEmpresa(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  campanhaId: string | null | undefined,
): Promise<boolean> {
  if (!campanhaId) return true;
  const { data } = await admin
    .from("demand_campaigns")
    .select("id")
    .eq("organization_id", orgId)
    .eq("id", campanhaId)
    .maybeSingle();
  return Boolean(data);
}

/** No Essencial o lembrete é um só para a empresa: serviço novo nasce com ele. */
async function lembreteDaEmpresa(admin: ReturnType<typeof createAdminClient>, orgId: string) {
  if ((await planoDaOrganizacao(admin, orgId)) !== "essencial") return {};
  const { data } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgId)
    .maybeSingle();
  const mensagens = lerMensagens(data?.settings);
  return mensagens ? camposDoLembrete(mensagens) : {};
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await resolveAuthDual(req, {
    requestId,
    resource: "calendar_event_types",
    role: "manager",
    scope: "mcp:write",
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.idioma ?? "pt-BR");

  const teto = await tetoDeEscritaDoToken(authz, "agenda_tipos", requestId ?? "");
  if (teto) return teto;

  const lido = criarSchema.safeParse(await req.json().catch(() => ({})));
  if (!lido.success) {
    // A mensagem do Zod passa pelo dicionário, e não direto ao corpo da resposta:
    // as recusas de `reminder_minutes_before` são escritas em português nesta
    // rota, e quem opera em espanhol as receberia cruas. Texto sem entrada
    // degrada para ele mesmo — que é o contrato de `traduzir`.
    return fail("validation_failed", t(lido.error.issues[0]?.message ?? "corpo inválido"), 422, {
      requestId,
    });
  }

  const admin = createAdminClient();
  const { horarios, evento, demand_campaign_id: campanhaId, ...colunas } = lido.data;
  if (!(await campanhaEhDaEmpresa(admin, authz.organizationId, campanhaId)))
    return fail("not_found", t("Campanha não encontrada."), 404, { requestId });
  const lembrete = await lembreteDaEmpresa(admin, authz.organizationId);
  const { data, error } = await admin
    .from("calendar_event_types")
    .insert({
      ...lembrete,
      ...colunas,
      organization_id: authz.organizationId,
      slug: slugDe(colunas.name),
    })
    .select("id, slug")
    .single();

  if (error) {
    // 23505 é o slug repetido — recusa esperada, não erro de sistema.
    if (error.code === "23505") {
      return fail("conflict", `Já existe um tipo com o nome "${lido.data.name}".`, 409, {
        requestId,
      });
    }
    return fail("internal_error", error.message, 500, { requestId });
  }
  if (
    !(await gravarQuandoAcontece(admin, authz.organizationId, data.id, {
      horarios: horarios ?? undefined,
      evento: evento ?? undefined,
    }))
  )
    return fail("internal_error", SEM_HORARIOS, 500, { requestId });
  const semCampanha = await ligarACampanha(
    admin,
    authz.organizationId,
    data.id,
    campanhaId ?? undefined,
  );

  await audit({
    actorUserId: authz.actor.type === "user" ? authz.actor.id : null,
    actorApiTokenId: authz.apiTokenId ?? null,
    action: "agenda.tipo_criado",
    organizationId: authz.organizationId,
    resourceType: "calendar_event_types",
    resourceId: data.id,
    metadata: {
      nome: lido.data.name,
      categoria: lido.data.category,
      duracao: lido.data.duration_minutes,
      ...(evento ? { evento: evento.length } : {}),
      ...(campanhaId ? { demand_campaign_id: campanhaId } : {}),
    },
  });
  // O tipo já existe: a tela guarda o id e, ao salvar de novo, corrige este em vez de criar outro.
  return ok(
    { ...data, ...(semCampanha ? { aviso: semCampanha.mensagem } : {}) },
    { requestId, status: 201 },
  );
}

export async function PATCH(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await resolveAuthDual(req, {
    requestId,
    resource: "calendar_event_types",
    role: "manager",
    scope: "mcp:write",
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.idioma ?? "pt-BR");

  const teto = await tetoDeEscritaDoToken(authz, "agenda_tipos", requestId ?? "");
  if (teto) return teto;

  const lido = alterarSchema.safeParse(await req.json().catch(() => ({})));
  if (!lido.success) {
    // Idem ao POST: o dicionário na borda, para a recusa do lembrete chegar
    // legível a quem opera em espanhol.
    return fail("validation_failed", t(lido.error.issues[0]?.message ?? "corpo inválido"), 422, {
      requestId,
    });
  }
  const { id, horarios, evento, demand_campaign_id: campanhaId, ...bruto } = lido.data;
  const campos = Object.fromEntries(Object.entries(bruto).filter(([, v]) => v !== undefined));
  const foraDaTabela = { horarios, evento, demand_campaign_id: campanhaId };
  const extras = Object.entries(foraDaTabela).flatMap(([k, v]) => (v === undefined ? [] : [k]));
  if (Object.keys(campos).length === 0 && extras.length === 0) {
    // Recusa em vez de UPDATE vazio: "alterei" sobre nada é a mesma família de
    // mentira que o "Marcado ✓" sem linha no banco.
    return fail("validation_failed", t("Nenhum campo para alterar."), 422, { requestId });
  }

  const admin = createAdminClient();
  if (!(await campanhaEhDaEmpresa(admin, authz.organizationId, campanhaId)))
    return fail("not_found", t("Campanha não encontrada."), 404, { requestId });
  const tabela = admin.from("calendar_event_types");
  const { data, error } = await (
    Object.keys(campos).length > 0 ? tabela.update(campos).select("id") : tabela.select("id")
  )
    .eq("id", id)
    .eq("organization_id", authz.organizationId)
    .not("slug", "like", PADRAO_DE_EXCLUIDO)
    .maybeSingle();

  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!data) return fail("not_found", t("Tipo de agendamento não encontrado."), 404, { requestId });
  if (!(await gravarQuandoAcontece(admin, authz.organizationId, id, { horarios, evento })))
    return fail("internal_error", SEM_HORARIOS, 500, { requestId });
  const semCampanha = await ligarACampanha(admin, authz.organizationId, id, campanhaId);

  await audit({
    actorUserId: authz.actor.type === "user" ? authz.actor.id : null,
    actorApiTokenId: authz.apiTokenId ?? null,
    action: "agenda.tipo_alterado",
    organizationId: authz.organizationId,
    resourceType: "calendar_event_types",
    resourceId: id,
    metadata: {
      campos: [...Object.keys(campos), ...extras],
    },
  });
  if (semCampanha)
    return fail(semCampanha.codigo, semCampanha.mensagem, semCampanha.http, { requestId });
  return ok(data, { requestId });
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = req.headers.get("x-request-id") ?? randomUUID();
  const authz = await resolveAuthDual(req, {
    requestId,
    resource: "calendar_event_types",
    role: "manager",
    scope: "mcp:write",
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.idioma ?? "pt-BR");

  const teto = await tetoDeEscritaDoToken(authz, "agenda_tipos", requestId ?? "");
  if (teto) return teto;

  const lido = desativarSchema.safeParse(await req.json().catch(() => ({})));
  if (!lido.success) return fail("validation_failed", t("corpo inválido"), 422, { requestId });

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("calendar_event_types")
    .update({ is_active: false })
    .eq("id", lido.data.id)
    .eq("organization_id", authz.organizationId)
    .select("id")
    .maybeSingle();

  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!data) return fail("not_found", t("Tipo de agendamento não encontrado."), 404, { requestId });

  await audit({
    actorUserId: authz.actor.type === "user" ? authz.actor.id : null,
    actorApiTokenId: authz.apiTokenId ?? null,
    action: "agenda.tipo_desativado",
    organizationId: authz.organizationId,
    resourceType: "calendar_event_types",
    resourceId: lido.data.id,
    metadata: {},
  });
  return ok(data, { requestId });
}
