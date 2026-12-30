import { createHash } from "node:crypto";

import { patchContactHandler, createContactHandler } from "@/app/api/v1/contacts/_handler";
import { marcarAgendamentoHandler } from "@/app/api/v1/agenda/agendamentos/_handler";
import { horariosLivresDaOrg } from "@/lib/agenda/consulta";
import { atendentesDoTipo } from "@/lib/agenda/equipe";
import { eventoJaPassou, lerEventoDoTipo } from "@/lib/agenda/evento-do-tipo";
import {
  caminhoDaPaginaPublica,
  DIAS_POR_VEZ,
  MAXIMO_DE_HORARIOS_POR_CLIENTE,
  paginaPublicaLigada,
  QUALQUER_PROFISSIONAL,
  type MarcacaoFeita,
  type MarcacaoPublica,
  type ProfissionalPublico,
  type ServicoPublico,
} from "@/lib/agenda/pagina-publica";
import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import type { HandlerCtx } from "@/lib/api/handlers/types";
import { ApiError } from "@/lib/api/types";
import { cssDaMarca, ESCOPO_DA_ORGANIZACAO } from "@/lib/branding/css";
import { marcaDaInstalacao } from "@/lib/branding/instalacao";
import { resolverMarcaDaOrganizacao } from "@/lib/branding/organizacao";
import { encontrarContatoPorTelefoneComBloqueio } from "@/lib/channels/contato-por-telefone";
import { env } from "@/lib/env";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";
import { chaveDoDia, inicioDoDia, somarDias } from "@/lib/inicio/datas";
import { logger } from "@/lib/logger";
import { entregarNotificacao } from "@/lib/notifications/entregar-notificacao";
import { equipeQueDistribui } from "@/lib/notifications/montar-avisos";
import { ehOperante } from "@/lib/organizacao/operante";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { availabilityScheduleSchema } from "@/lib/schemas/routing";
import type { createAdminClient } from "@/lib/supabase/admin";
import { fusoUtilizavel } from "@/lib/tempo/fusos";

/**
 * A PÁGINA PÚBLICA DE AGENDAMENTO, do lado do servidor.
 *
 * Roda com a chave de serviço (quem abre a página não tem sessão, então não há RLS para consultar por
 * ele). Por isso a regra de segurança mora AQUI:
 *   1. a empresa sai do ENDEREÇO e é resolvida no banco; toda consulta filtra por ela, e id nenhum
 *      que venha do navegador vale sem ser conferido contra ela;
 *   2. só existe página no plano Essencial (é nele que o banco impede dois clientes no mesmo horário),
 *      com a empresa ativa e a página ligada; qualquer falha é o mesmo "não existe";
 *   3. nada do cadastro volta para quem marca: nem se o telefone já era cliente.
 */
type Admin = ReturnType<typeof createAdminClient>;

export interface EmpresaDaPagina {
  id: string;
  slug: string;
  nome: string;
  fuso: string;
  politicaDePrivacidade: string | null;
  settings: Record<string, unknown> | null;
}

/** A empresa ativa deste endereço. Quem chama decide se a página pedida está no ar. */
export async function empresaPublica(admin: Admin, slug: string): Promise<EmpresaDaPagina | null> {
  if (!/^[a-z0-9-]{1,64}$/i.test(slug)) return null;
  const { data } = await admin
    .from("organizations")
    .select("id, slug, display_name, status, timezone, settings, privacy_policy_url")
    .eq("slug", slug.toLowerCase())
    .maybeSingle();
  if (!data || !ehOperante(data.status)) return null;
  return {
    id: data.id,
    slug: String(data.slug),
    nome: data.display_name.trim(),
    fuso: fusoUtilizavel(data.timezone),
    politicaDePrivacidade: /^https?:\/\//i.test(data.privacy_policy_url ?? "")
      ? data.privacy_policy_url
      : null,
    settings: (data.settings as Record<string, unknown> | null) ?? null,
  };
}

/** A mesma empresa, só quando ela tem a página de AGENDAMENTO no ar. */
export async function empresaDaPagina(admin: Admin, slug: string): Promise<EmpresaDaPagina | null> {
  const empresa = await empresaPublica(admin, slug);
  if (!empresa || !paginaPublicaLigada(empresa.settings)) return null;
  return (await planoDaOrganizacao(admin, empresa.id)) === "essencial" ? empresa : null;
}

/** Para o site: onde se agenda e quais serviços dá para marcar. Nulo com a página fora do ar. */
export async function agendamentoDaEmpresa(
  admin: Admin,
  empresa: Pick<EmpresaDaPagina, "id" | "slug" | "settings">,
): Promise<{ caminho: string; servicos: string[] } | null> {
  if (!paginaPublicaLigada(empresa.settings)) return null;
  if ((await planoDaOrganizacao(admin, empresa.id)) !== "essencial") return null;
  const servicos = await servicosDaPagina(admin, empresa.id);
  return { caminho: caminhoDaPaginaPublica(empresa.slug), servicos: servicos.map((s) => s.id) };
}

/** O logo e a cor da empresa, só quando são dela (a marca da instalação não aparece para o cliente). */
export async function visualDaPagina(
  empresa: Pick<EmpresaDaPagina, "settings">,
): Promise<{ logoUrl: string | null; css: string | null }> {
  const marca = resolverMarcaDaOrganizacao(empresa.settings, await marcaDaInstalacao(), env);
  return {
    logoUrl: marca.origens.logoUrl === "organizacao" ? marca.logoUrl : null,
    css:
      marca.origens.cor === "organizacao" ? cssDaMarca(marca.cor, ESCOPO_DA_ORGANIZACAO).css : null,
  };
}

async function nomeDoProfissional(admin: Admin, id: string): Promise<string> {
  const { data } = await admin.auth.admin.getUserById(id);
  const nome = data.user?.user_metadata?.full_name;
  return (typeof nome === "string" && nome.trim()) || "Profissional";
}

/** Os serviços que dá para marcar: ligados e com alguém da empresa que atende e tem horário. */
export async function servicosDaPagina(admin: Admin, orgId: string): Promise<ServicoPublico[]> {
  const [tipos, equipe, membros, jornadas, empresa] = await Promise.all([
    admin
      .from("calendar_event_types")
      .select(
        "id, name, duration_minutes, default_price_cents, booking_window_days, default_owner_user_id",
      )
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(100),
    admin
      .from("calendar_event_type_attendants")
      .select("event_type_id, user_id, priority")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("priority", { ascending: true }),
    admin
      .from("user_organizations")
      .select("user_id")
      .eq("organization_id", orgId)
      .is("revoked_at", null),
    admin.from("attendant_availability").select("user_id, schedule").eq("organization_id", orgId),
    admin.from("organizations").select("settings, timezone").eq("id", orgId).maybeSingle(),
  ]);
  if (tipos.error || membros.error || jornadas.error || empresa.error)
    throw new Error("página de agendamento: não foi possível ler os serviços");
  const ativos = new Set((membros.data ?? []).map((m) => m.user_id));
  const atende = new Set(
    (jornadas.data ?? [])
      .filter((j) => {
        const lida = availabilityScheduleSchema.safeParse(j.schedule);
        return lida.success && lida.data.windows.length > 0 && ativos.has(j.user_id);
      })
      .map((j) => j.user_id),
  );
  const eventoDe = (tipoId: string) => lerEventoDoTipo(empresa.data?.settings, tipoId);
  const doServico = (tipo: { id: string; default_owner_user_id: string | null }): string[] => {
    const lista = (equipe.data ?? [])
      .filter((e) => e.event_type_id === tipo.id)
      .map((e) => e.user_id);
    const quem = lista.length > 0 ? lista : [tipo.default_owner_user_id];
    // No evento vale o horário do evento: quem atende não precisa ter horário semanal.
    const podem = eventoDe(tipo.id) ? ativos : atende;
    return quem.filter((id): id is string => id !== null && podem.has(id));
  };
  const hoje = chaveDoDia(new Date(), fusoUtilizavel(empresa.data?.timezone));
  const comGente = (tipos.data ?? [])
    .map((tipo) => ({ tipo, quem: doServico(tipo), evento: eventoDe(tipo.id) }))
    // Evento que já aconteceu não tem o que oferecer.
    .filter((s) => s.quem.length > 0 && !(s.evento && eventoJaPassou(s.evento, hoje)));
  const pessoas = new Map<string, ProfissionalPublico>(
    await Promise.all(
      [...new Set(comGente.flatMap((s) => s.quem))].map(
        async (id) => [id, { id, nome: await nomeDoProfissional(admin, id) }] as const,
      ),
    ),
  );
  return comGente.map(({ tipo, quem, evento }) => ({
    id: tipo.id,
    nome: tipo.name,
    minutos: tipo.duration_minutes,
    preco_centavos: tipo.default_price_cents,
    janela_em_dias: tipo.booking_window_days,
    evento,
    profissionais: quem.map((id) => pessoas.get(id)!),
  }));
}

/** Quem faz este serviço NESTA empresa; vazio quando o serviço não é dela ou está desligado. */
async function quemFaz(admin: Admin, orgId: string, servicoId: string): Promise<string[]> {
  const { data } = await admin
    .from("calendar_event_types")
    .select("id, default_owner_user_id")
    .eq("organization_id", orgId)
    .eq("id", servicoId)
    .eq("is_active", true)
    .maybeSingle();
  if (!data) return [];
  const lista = await atendentesDoTipo(admin, orgId, data.id, data.default_owner_user_id);
  return lista.map((a) => a.user_id);
}

/** Os horários livres por dia (no relógio da empresa), a partir de `de`. `null` = serviço inexistente. */
export async function horariosDaPagina(
  admin: Admin,
  empresa: EmpresaDaPagina,
  pedido: { servico: string; profissional: string; de: string },
  agora = new Date(),
  dias = DIAS_POR_VEZ,
): Promise<Record<string, string[]> | null> {
  const equipe = await quemFaz(admin, empresa.id, pedido.servico);
  const escolhidos =
    pedido.profissional === QUALQUER_PROFISSIONAL
      ? equipe
      : equipe.filter((id) => id === pedido.profissional);
  if (escolhidos.length === 0) return null;
  const hoje = chaveDoDia(agora, empresa.fuso);
  const de = pedido.de > hoje ? pedido.de : hoje;
  const consultas = await Promise.all(
    escolhidos.map((ownerUserId) =>
      horariosLivresDaOrg(admin, empresa.id, {
        eventTypeId: pedido.servico,
        ownerUserId,
        de: inicioDoDia(de, empresa.fuso),
        ate: inicioDoDia(somarDias(de, dias), empresa.fuso),
        agora,
      }),
    ),
  );
  const instantes = new Set<string>();
  for (const c of consultas)
    if (c.ok && c.publicouHorarios) for (const s of c.slots) instantes.add(s.inicio.toISOString());
  const porDia: Record<string, string[]> = {};
  for (const iso of [...instantes].sort())
    (porDia[chaveDoDia(new Date(iso), empresa.fuso)] ??= []).push(iso);
  return porDia;
}

// ── Limites de uso ──────────────────────────────────────────────────────────

const resumo = (v: string) => createHash("sha256").update(v).digest("hex");
const ipDe = (h: { get(nome: string): string | null }) => resumo(ipDoCliente(h) ?? "local");

/** Abrir a página e consultar horários. */
export async function consultaPermitida(h: { get(nome: string): string | null }): Promise<boolean> {
  return (await checkRateLimit(`agendar-ver:${ipDe(h)}`, 120, 60)).allowed;
}

/** Marcar: por quem pede, por WhatsApp e por empresa (o teto que segura um ataque de muitos IPs). */
async function marcacaoPermitida(
  h: { get(nome: string): string | null },
  orgId: string,
  telefone: string,
): Promise<boolean> {
  const limites = await Promise.all([
    checkRateLimit(`agendar-ip:${orgId}:${ipDe(h)}`, 10, 600),
    checkRateLimit(`agendar-fone:${orgId}:${resumo(telefone)}`, 10, 3600),
    checkRateLimit(`agendar-org:${orgId}`, 120, 3600),
  ]);
  return limites.every((l) => l.allowed);
}

// ── Marcar ──────────────────────────────────────────────────────────────────

export type RecusaDaMarcacao = "muitos_pedidos" | "horario_ocupado" | "fale_com_a_empresa";
export type ResultadoDaMarcacao =
  { ok: true; marcacao: MarcacaoFeita } | { ok: false; motivo: RecusaDaMarcacao };

interface ClienteDaMarcacao {
  id: string;
  /** O nome que ele escreveu, quando o cadastro já tinha outro. */
  outroNome: string | null;
}

const igual = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base" }) === 0;

/**
 * Cria o cliente, ou usa o que já tem este WhatsApp. O nome do cadastro nunca é trocado por aqui
 * (qualquer pessoa pode digitar o telefone de outra): só preenche quando está vazio. `null` =
 * contato bloqueado pela empresa.
 */
async function clienteDaMarcacao(
  admin: Admin,
  ctx: HandlerCtx,
  pedido: MarcacaoPublica,
): Promise<ClienteDaMarcacao | null> {
  const org = ctx.organization_id;
  const achar = () => encontrarContatoPorTelefoneComBloqueio(admin, org, pedido.telefone);
  let existente = await achar();
  if (!existente) {
    try {
      const { contact } = await createContactHandler(admin, ctx, {
        name: pedido.nome,
        phone_number: pedido.telefone,
        source: "Página de agendamento",
        // Só o necessário para falar do horário marcado; divulgação ele não autorizou.
        consent: {
          transactional: {
            granted_at: new Date().toISOString(),
            source: "pagina_de_agendamento",
            version: "1",
          },
          marketing: { granted_at: null, source: null, version: null },
          profiling: { granted_at: null, source: null, version: null },
        },
      });
      return { id: contact.id, outroNome: null };
    } catch (erro) {
      // Dois pedidos do mesmo telefone ao mesmo tempo: o outro criou primeiro.
      if (!(erro instanceof ApiError && erro.code === "contact_exists")) throw erro;
      existente = await achar();
      if (!existente) throw erro;
    }
  }
  if (existente.is_blocked) return null;
  const { data: cadastro } = await admin
    .from("contacts")
    .select("name, display_name")
    .eq("organization_id", org)
    .eq("id", existente.id)
    .maybeSingle();
  const nomeAtual = cadastro?.name?.trim() || "";
  if (!nomeAtual) {
    await patchContactHandler(admin, ctx, existente.id, { name: pedido.nome });
    return { id: existente.id, outroNome: null };
  }
  return { id: existente.id, outroNome: igual(nomeAtual, pedido.nome) ? null : pedido.nome };
}

export async function jaSeguraDemais(
  admin: Admin,
  orgId: string,
  contactId: string,
  inicio: string,
): Promise<boolean> {
  const { count, error } = await admin
    .from("calendar_appointments")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("contact_id", contactId)
    .eq("source", "public_page")
    .in("status", ["pending", "confirmed"])
    .gte("starts_at", new Date().toISOString())
    // O próprio pedido repetido (internet caiu na resposta) não conta contra ele.
    .neq("starts_at", inicio);
  if (error) throw new Error(`página de agendamento: ${error.message}`);
  return (count ?? 0) >= MAXIMO_DE_HORARIOS_POR_CLIENTE;
}

export async function marcarPelaPagina(
  admin: Admin,
  empresa: EmpresaDaPagina,
  pedido: MarcacaoPublica,
  pedidoHttp: { headers: Headers; requestId: string; chave: string | null },
): Promise<ResultadoDaMarcacao> {
  const org = empresa.id;
  if (!(await marcacaoPermitida(pedidoHttp.headers, org, pedido.telefone)))
    return { ok: false, motivo: "muitos_pedidos" };

  const equipe = await quemFaz(admin, org, pedido.servico);
  const escolheu = pedido.profissional !== QUALQUER_PROFISSIONAL;
  if (equipe.length === 0 || (escolheu && !equipe.includes(pedido.profissional)))
    return { ok: false, motivo: "horario_ocupado" };

  const inicio = new Date(pedido.inicio).toISOString();
  const ctx: HandlerCtx = {
    organization_id: org,
    actor: { type: "public_page", id: org },
    requestId: pedidoHttp.requestId,
    // O telefone entra na chave: a mesma chave na mão de outra pessoa não devolve a marcação dela.
    idempotencyKey: pedidoHttp.chave
      ? `pagina:${resumo(`${pedidoHttp.chave}|${pedido.telefone}`)}`
      : undefined,
  };

  // Confere o horário ANTES de mexer no cadastro: horário inválido não cria cliente.
  const repetida = await marcacaoJaFeita(admin, org, pedido, inicio);
  if (repetida) return { ok: true, marcacao: repetida };
  const dia = chaveDoDia(new Date(inicio), empresa.fuso);
  const livres = await horariosDaPagina(admin, empresa, { ...pedido, de: dia });
  if (!livres?.[dia]?.includes(inicio)) return ocupadoOuDele(admin, org, pedido, inicio);

  const cliente = await clienteDaMarcacao(admin, ctx, pedido);
  if (!cliente || (await jaSeguraDemais(admin, org, cliente.id, inicio)))
    return { ok: false, motivo: "fale_com_a_empresa" };

  const notas = [
    "Marcado pelo cliente na página de agendamento.",
    cliente.outroNome ? `Nome informado: ${cliente.outroNome}` : null,
    pedido.recado ? `Recado: ${pedido.recado}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  let criado: Record<string, unknown>;
  try {
    criado = await marcarAgendamentoHandler(admin, ctx, {
      event_type_id: pedido.servico,
      starts_at: inicio,
      ...(escolheu ? { owner_user_id: pedido.profissional } : { distribuir: true }),
      contact_id: cliente.id,
      notes: notas,
    });
  } catch (erro) {
    // 422 é regra da agenda (alguém pegou o horário antes); 409 é o mesmo pedido em dobro.
    if (erro instanceof ApiError && (erro.status === 422 || erro.status === 409))
      return ocupadoOuDele(admin, org, pedido, inicio, erro.status === 409 ? 4 : 1);
    throw erro;
  }

  const marcacao = await lerMarcacao(admin, org, String(criado.id));
  if (!marcacao) throw new Error("página de agendamento: marcação não encontrada depois de gravar");
  void avisarAEquipe(admin, empresa, String(criado.id), marcacao, pedido.nome).catch((erro) =>
    logger.warn("[agenda] aviso da página de agendamento não saiu", {
      organization_id: org,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    }),
  );
  return { ok: true, marcacao: marcacao.publica };
}

export interface MarcacaoLida {
  publica: MarcacaoFeita;
  profissionalId: string;
}

export async function lerMarcacao(
  admin: Admin,
  orgId: string,
  id: string,
): Promise<MarcacaoLida | null> {
  const { data } = await admin
    .from("calendar_appointments")
    .select("starts_at, ends_at, owner_user_id, event_type_id")
    .eq("organization_id", orgId)
    .eq("id", id)
    .maybeSingle();
  if (!data?.owner_user_id || !data.event_type_id) return null;
  const { data: tipo } = await admin
    .from("calendar_event_types")
    .select("name")
    .eq("organization_id", orgId)
    .eq("id", data.event_type_id)
    .maybeSingle();
  return {
    profissionalId: data.owner_user_id,
    publica: {
      inicio: new Date(data.starts_at).toISOString(),
      fim: new Date(data.ends_at).toISOString(),
      servico: tipo?.name ?? "Atendimento",
      profissional: await nomeDoProfissional(admin, data.owner_user_id),
    },
  };
}

/**
 * O mesmo WhatsApp já marcou este serviço neste horário pela página? Então o pedido é repetido (dois
 * toques, internet que caiu) e a resposta é a marcação que já existe.
 */
async function marcacaoJaFeita(
  admin: Admin,
  orgId: string,
  pedido: MarcacaoPublica,
  inicio: string,
): Promise<MarcacaoFeita | null> {
  const contato = await encontrarContatoPorTelefoneComBloqueio(admin, orgId, pedido.telefone);
  return contato ? marcacaoDoContato(admin, orgId, contato.id, pedido.servico, inicio) : null;
}

/** A marcação que este contato já fez sozinho, deste serviço e neste horário. */
export async function marcacaoDoContato(
  admin: Admin,
  orgId: string,
  contatoId: string,
  servicoId: string,
  inicio: string,
): Promise<MarcacaoFeita | null> {
  const { data } = await admin
    .from("calendar_appointments")
    .select("id")
    .eq("organization_id", orgId)
    .eq("contact_id", contatoId)
    .eq("event_type_id", servicoId)
    .eq("starts_at", inicio)
    .eq("source", "public_page")
    .in("status", ["pending", "confirmed"])
    .limit(1)
    .maybeSingle();
  return data ? ((await lerMarcacao(admin, orgId, data.id))?.publica ?? null) : null;
}

/** O horário não está livre: é de outra pessoa, ou deste mesmo pedido feito em dobro (dois toques)? */
async function ocupadoOuDele(
  admin: Admin,
  orgId: string,
  pedido: MarcacaoPublica,
  inicio: string,
  tentativas = 1,
): Promise<ResultadoDaMarcacao> {
  for (let i = 0; i < tentativas; i++) {
    // O pedido gêmeo ainda pode estar gravando.
    if (i > 0) await new Promise((r) => setTimeout(r, 400));
    const feita = await marcacaoJaFeita(admin, orgId, pedido, inicio);
    if (feita) return { ok: true, marcacao: feita };
  }
  return { ok: false, motivo: "horario_ocupado" };
}

/** O profissional e os gestores ficam sabendo na hora (sino e celular). */
export async function avisarAEquipe(
  admin: Admin,
  empresa: EmpresaDaPagina,
  id: string,
  { publica, profissionalId }: MarcacaoLida,
  cliente: string,
): Promise<void> {
  const quando = new Intl.DateTimeFormat("pt-BR", {
    timeZone: empresa.fuso,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(publica.inicio));
  await entregarNotificacao(admin, empresa.id, {
    destinatarios: [profissionalId, ...(await equipeQueDistribui(admin, empresa.id))],
    aviso: {
      categoria: "crm",
      titulo: `Novo horário: ${cliente}`,
      corpo: `${publica.servico} com ${publica.profissional}, ${quando}.`,
      acoes: [{ rotulo: "Ver na agenda", href: `/app/agenda?compromisso=${id}` }],
      tag: `agenda:${id}`,
    },
  });
}
