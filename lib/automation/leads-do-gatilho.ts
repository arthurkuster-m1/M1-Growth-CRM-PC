/**
 * QUEM O GATILHO PEGARIA AGORA — a lista que «Executar este passo» mostra e que a rotina percorre.
 *
 * Um gatilho de acontecimento não tem lista: ele reage. Para poder testar sem esperar, este arquivo faz a pergunta ao
 * contrário («quem está hoje na situação que ele espera?»): quem tem a tag, quem está na etapa, quem foi ganho, quem
 * faz aniversário hoje. As condições são conferidas pelo mesmo `evaluateConditions` do motor. Quando a situação só
 * existe no instante do acontecimento (o texto exato da mensagem), a lista é aproximada e avisa (`aproximado`).
 *
 * Toda consulta filtra a organização; contato pessoal, mesclado ou anonimizado nunca entra.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { partesNoFuso } from "@/lib/agenda/fuso";
import { comTagsUnidas } from "@/lib/automation/contexto-das-condicoes";
import { evaluateConditions, resolveField, type RuleCondition } from "@/lib/automation/conditions";
import { fotoDasLinhas } from "@/lib/automation/foto-do-lead";
import { configDoGatilhoDeData } from "@/lib/automation/gatilho-de-data-do-funil";
import { configDaEtapaParada, configDoSilencio } from "@/lib/automation/gatilhos-de-tempo";
import type { FotoDoLead } from "@/lib/automation/variaveis";
import { triggerConfigSchema } from "@/lib/followup/api-schemas";
import { GATILHO_DA_LISTA, lerGatilhoDeClientes, passaNoFiltro } from "@/lib/listas/filtro";
import { clientesDaLista, comCampanhas, lerClientes, lerLista } from "@/lib/listas/servidor";

type Linha = Record<string, unknown>;

export interface AlvoDoGatilho {
  contact_id: string | null;
  lead_id: string | null;
  appointment_id: string | null;
  foto: FotoDoLead;
}

export interface LeadsDoGatilho {
  alvos: AlvoDoGatilho[];
  /** Há mais gente do que coube na lista. */
  cortado: boolean;
  /** O gatilho depende de um instante que não dá para refazer: a lista mostra os casos mais recentes. */
  aproximado: boolean;
}

const PAGINA = 1000;
const MAX_PAGINAS = 5;
const DIA_MS = 86_400_000;

interface Candidato {
  lead?: Linha | null;
  contact?: Linha | null;
  appointment?: Linha | null;
  event?: Linha;
}

interface Consulta {
  /** Uma página de candidatos; vazia = acabou. */
  pagina: (de: number, ate: number) => Promise<Candidato[]>;
  condicoes: RuleCondition[];
  /** O que o banco não sabe filtrar. */
  tambem?: (c: Candidato) => boolean;
  aproximado?: boolean;
}

const COM_CONTATO = "*, contacts:contact_id(*)";
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export async function leadsDoGatilho(
  admin: SupabaseClient,
  organizationId: string,
  triggerConfig: unknown,
  opcoes: { limite: number; agora?: Date } = { limite: 50 },
): Promise<LeadsDoGatilho> {
  const lido = triggerConfigSchema.safeParse(triggerConfig);
  if (!lido.success) return { alvos: [], cortado: false, aproximado: false };
  const agora = opcoes.agora ?? new Date();
  const consulta = await consultaDo(admin, organizationId, lido.data, agora);

  const achados: Candidato[] = [];
  const vistos = new Set<string>();
  let ignorouCondicao = false;
  let cortado = false;
  varrer: for (let n = 0; n < MAX_PAGINAS; n++) {
    const pagina = await consulta.pagina(n * PAGINA, (n + 1) * PAGINA - 1);
    for (const c of await comNegocio(admin, organizationId, pagina)) {
      const pessoa = c.contact;
      if (pessoa && (pessoa.is_personal || pessoa.is_anonymized || pessoa.is_merged_into)) continue;
      // Uma pessoa com dois negócios entra uma vez só: ninguém quer a mesma mensagem em dobro.
      const chave = str(pessoa?.id) ?? str(c.lead?.id) ?? str(c.appointment?.id);
      if (!chave || vistos.has(chave)) continue;
      if (consulta.tambem && !consulta.tambem(c)) continue;
      const contexto = comTagsUnidas({
        event: c.event ?? {},
        ...(c.lead ? { lead: c.lead } : {}),
        ...(pessoa ? { contact: pessoa } : {}),
        ...(c.appointment ? { appointment: c.appointment } : {}),
      });
      const verificaveis = consulta.condicoes.filter(
        (x) => !soNoInstante(x.field) || resolveField(contexto, x.field) !== undefined,
      );
      if (verificaveis.length < consulta.condicoes.length) ignorouCondicao = true;
      if (!evaluateConditions(verificaveis, contexto)) continue;
      if (achados.length >= opcoes.limite) {
        cortado = true;
        break varrer;
      }
      vistos.add(chave);
      achados.push(c);
    }
    if (pagina.length < PAGINA) break;
    if (n === MAX_PAGINAS - 1) cortado = true;
  }
  return {
    alvos: await comFotos(admin, organizationId, achados),
    cortado,
    aproximado: consulta.aproximado === true || ignorouCondicao,
  };
}

const soNoInstante = (campo: string) =>
  campo.startsWith("event.") || campo.startsWith("conversation.");

/** Qualquer lead, pelo nome ou telefone: para testar com quem se quer, fora da lista do gatilho. */
export async function buscarLeads(
  admin: SupabaseClient,
  organizationId: string,
  busca: string,
  limite: number,
): Promise<AlvoDoGatilho[]> {
  // Vírgula, parêntese, aspas e curingas são sintaxe do filtro, não busca.
  const termo = busca
    .replace(/[,()"'\\%*:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (termo.length < 2) return [];
  const digitos = termo.replace(/\D/g, "");
  const filtros = [`name.ilike.*${termo}*`, `display_name.ilike.*${termo}*`];
  if (digitos.length >= 4) filtros.push(`phone_number.ilike.*${digitos}*`);
  const { data, error } = await admin
    .from("contacts")
    .select("*")
    .eq("organization_id", organizationId)
    .eq("is_personal", false)
    .eq("is_anonymized", false)
    .is("is_merged_into", null)
    .or(filtros.join(","))
    .order("updated_at", { ascending: false })
    .limit(limite);
  if (error) throw new Error(error.message);
  const candidatos = ((data ?? []) as Linha[]).map((contact) => ({ contact }));
  return comFotos(admin, organizationId, await comNegocio(admin, organizationId, candidatos));
}

export interface IdDeAlvo {
  contact_id?: string | null;
  lead_id?: string | null;
  appointment_id?: string | null;
}

/** Os leads que a tela escolheu, relidos do banco pela organização: id de fora não passa. */
export async function alvosPorId(
  admin: SupabaseClient,
  organizationId: string,
  ids: readonly IdDeAlvo[],
): Promise<AlvoDoGatilho[]> {
  const [leads, contatos, compromissos] = await Promise.all([
    porIds(
      admin,
      organizationId,
      "crm_leads",
      COM_CONTATO,
      ids.map((i) => i.lead_id),
    ),
    porIds(
      admin,
      organizationId,
      "contacts",
      "*",
      ids.map((i) => i.contact_id),
    ),
    porIds(
      admin,
      organizationId,
      "calendar_appointments",
      "*",
      ids.map((i) => i.appointment_id),
    ),
  ]);
  const candidatos = ids.flatMap((i): Candidato[] => {
    const lead = i.lead_id ? leads.get(i.lead_id) : undefined;
    const contact =
      (lead?.contacts as Linha | null | undefined) ??
      (i.contact_id ? contatos.get(i.contact_id) : undefined);
    const appointment = i.appointment_id ? compromissos.get(i.appointment_id) : undefined;
    if (!lead && !contact) return [];
    if (contact?.is_personal || contact?.is_anonymized) return [];
    return [{ lead, contact, appointment }];
  });
  return comFotos(admin, organizationId, await comNegocio(admin, organizationId, candidatos));
}

async function porIds(
  admin: SupabaseClient,
  organizationId: string,
  tabela: string,
  colunas: string,
  ids: ReadonlyArray<string | null | undefined>,
): Promise<Map<string, Linha>> {
  const unicos = [...new Set(ids.filter((x): x is string => !!x))];
  const achados = new Map<string, Linha>();
  for (let i = 0; i < unicos.length; i += 100) {
    const { data, error } = await admin
      .from(tabela)
      .select(colunas)
      .eq("organization_id", organizationId)
      .in("id", unicos.slice(i, i + 100));
    if (error) throw new Error(error.message);
    for (const l of (data ?? []) as unknown as Linha[]) achados.set(l.id as string, l);
  }
  return achados;
}

/** Quem veio só como contato ganha o negócio mais recente dele, se tiver. */
async function comNegocio(
  admin: SupabaseClient,
  organizationId: string,
  candidatos: Candidato[],
): Promise<Candidato[]> {
  const sem = [
    ...new Set(candidatos.flatMap((c) => (!c.lead && c.contact ? [c.contact.id as string] : []))),
  ];
  if (sem.length === 0) return candidatos;
  const porContato = new Map<string, Linha>();
  for (let i = 0; i < sem.length; i += 100) {
    const { data, error } = await admin
      .from("crm_leads")
      .select("*")
      .eq("organization_id", organizationId)
      .in("contact_id", sem.slice(i, i + 100))
      .order("updated_at", { ascending: false });
    if (error) throw new Error(error.message);
    for (const l of (data ?? []) as Linha[]) {
      if (!porContato.has(l.contact_id as string)) porContato.set(l.contact_id as string, l);
    }
  }
  return candidatos.map((c) =>
    c.lead || !c.contact ? c : { ...c, lead: porContato.get(c.contact.id as string) ?? null },
  );
}

async function comFotos(
  admin: SupabaseClient,
  organizationId: string,
  candidatos: Candidato[],
): Promise<AlvoDoGatilho[]> {
  if (candidatos.length === 0) return [];
  const { data: etapas, error } = await admin
    .from("crm_stages")
    .select("id, name, crm_pipelines:pipeline_id(name)")
    .eq("organization_id", organizationId);
  if (error) throw new Error(error.message);
  const porId = new Map(
    ((etapas ?? []) as unknown as Array<{ id: string; name: string }>).map((e) => [e.id, e]),
  );
  const donos = [...new Set(candidatos.flatMap((c) => str(c.lead?.owner_user_id) ?? []))];
  const nomes = new Map(
    await Promise.all(
      donos.slice(0, 50).map(async (id): Promise<[string, string | null]> => {
        try {
          const { data } = await admin.auth.admin.getUserById(id);
          return [id, str(data?.user?.user_metadata?.full_name)];
        } catch {
          return [id, null];
        }
      }),
    ),
  );
  return candidatos.map(({ lead, contact, appointment }) => ({
    contact_id: str(contact?.id),
    lead_id: str(lead?.id),
    appointment_id: str(appointment?.id),
    foto: fotoDasLinhas(
      contact ?? null,
      lead ?? null,
      porId.get(String(lead?.stage_id)) ?? null,
      nomes.get(String(lead?.owner_user_id)) ?? null,
    ),
  }));
}

// ─── a consulta de cada gatilho ──────────────────────────────────────────────

type Config = ReturnType<typeof triggerConfigSchema.parse>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- o construtor de consulta do PostgREST, sem tipos gerados
type Q = any;

async function consultaDo(
  admin: SupabaseClient,
  organizationId: string,
  config: Config,
  agora: Date,
): Promise<Consulta> {
  const paginas =
    (tabela: string, colunas: string, filtrar: (q: Q) => Q, vira: (l: Linha) => Candidato) =>
    async (de: number, ate: number): Promise<Candidato[]> => {
      const { data, error } = await filtrar(
        admin.from(tabela).select(colunas).eq("organization_id", organizationId),
      ).range(de, ate);
      if (error) throw new Error(error.message);
      return ((data ?? []) as Linha[]).map(vira);
    };
  const doNegocio = (filtrar: (q: Q) => Q, ordem = "updated_at") =>
    paginas(
      "crm_leads",
      COM_CONTATO,
      (q) => filtrar(q).order(ordem, { ascending: false }),
      (l) => {
        const { contacts, ...lead } = l;
        return { lead, contact: contacts as Linha | null, event: { to_stage_id: l.stage_id } };
      },
    );
  const daPessoa = (filtrar: (q: Q) => Q) =>
    paginas(
      "contacts",
      "*",
      (q) =>
        filtrar(q)
          .eq("is_personal", false)
          .eq("is_anonymized", false)
          .is("is_merged_into", null)
          .order("updated_at", { ascending: false }),
      (contact) => ({ contact, event: {} }),
    );
  const daConversa = (filtrar: (q: Q) => Q) =>
    paginas(
      "conversations",
      "contact_id, last_inbound_at, last_outbound_at, last_message_at, last_message_preview, contacts:contact_id(*)",
      (q) =>
        filtrar(q).not("contact_id", "is", null).order("last_message_at", { ascending: false }),
      (l) => ({ contact: l.contacts as Linha | null, event: { conversa: l } }),
    );
  const daAgenda = (filtrar: (q: Q) => Q) =>
    paginas(
      "calendar_appointments",
      "*, contacts:contact_id(*), calendar_event_types:event_type_id(name)",
      (q) => filtrar(q).not("contact_id", "is", null).order("starts_at", { ascending: false }),
      (l) => {
        const { contacts, calendar_event_types: tipo, ...appointment } = l;
        return {
          appointment,
          contact: contacts as Linha | null,
          event: { event_type_name: (tipo as { name?: string } | null)?.name ?? "" },
        };
      },
    );

  const antes = (ms: number) => new Date(agora.getTime() - ms).toISOString();
  const comAlgumaTag = (tags: string[] | undefined) => (c: Candidato) => {
    if (!tags?.length) return true;
    const { contact, lead } = comTagsUnidas({ contact: c.contact ?? {}, lead: c.lead ?? {} });
    const tem = new Set(
      [contact, lead].flatMap((x) => ((x as Linha).tags as string[] | null) ?? []).map(minusculas),
    );
    return tags.some((t) => tem.has(minusculas(t)));
  };

  switch (config.kind) {
    case "rotina":
      return {
        pagina: doNegocio((q) => q.eq("status", "open")),
        condicoes: config.params.conditions as RuleCondition[],
      };
    case "stage_change":
      return {
        pagina: doNegocio((q) => q.eq("stage_id", config.params.stage_id)),
        condicoes: [],
      };
    case "silence":
      return {
        pagina: daConversa((q) => {
          const calado = q.lte("last_inbound_at", antes(config.params.threshold_minutes * 60_000));
          return config.params.max_silence_minutes
            ? calado.gte("last_inbound_at", antes(config.params.max_silence_minutes * 60_000))
            : calado;
        }),
        condicoes: [],
        tambem: comAlgumaTag(config.params.segments),
      };
    case "inbound_after_silence":
      return {
        pagina: daConversa((q) => q.not("last_inbound_at", "is", null)),
        condicoes: [],
        tambem: comAlgumaTag(config.params.segments),
        aproximado: true,
      };
    case "case_opened":
      return {
        pagina: daConversa((q) => q.not("last_handoff_at", "is", null)),
        condicoes: [],
        aproximado: true,
      };
    case "appointment_no_show":
      return { pagina: daAgenda((q) => q.eq("status", "no_show")), condicoes: [] };
    case "event":
      break;
    default:
      // Lead novo (formato antigo), iniciada por outra automação, manual: os mais recentes.
      return {
        pagina: doNegocio((q) => q, "created_at"),
        condicoes: [],
        aproximado: config.kind !== "lead_created",
      };
  }

  const { event_type: evento, conditions, config: extra } = config.params;
  const condicoes = conditions as RuleCondition[];
  const etapa = condicoes.find((c) => c.field === "event.to_stage_id" && c.op === "eq")?.value;
  const daEtapa = (q: Q) => (etapa ? q.eq("stage_id", etapa) : q);

  switch (evento) {
    case "lead.created":
      return { pagina: doNegocio((q) => q, "created_at"), condicoes };
    case "lead.stage_changed":
      return { pagina: doNegocio(daEtapa, "stage_changed_at"), condicoes };
    case "lead.won":
    case "lead.lost":
      return {
        pagina: doNegocio((q) => q.eq("status", evento === "lead.won" ? "won" : "lost")),
        condicoes,
      };
    case "lead.reopened":
      return {
        pagina: doNegocio((q) => q.eq("status", "open")),
        condicoes,
        aproximado: true,
      };
    case "lead.assigned":
      return { pagina: doNegocio((q) => q.not("owner_user_id", "is", null)), condicoes };
    case "lead.stage_stale": {
      const c = configDaEtapaParada(extra);
      return {
        pagina: doNegocio((q) => {
          let r = daEtapa(q.eq("status", "open"));
          if (c) r = r.lte("stage_changed_at", antes(c.dias * DIA_MS));
          if (c?.pipeline_id) r = r.eq("pipeline_id", c.pipeline_id);
          return c?.stage_id ? r.eq("stage_id", c.stage_id) : r;
        }),
        condicoes,
      };
    }
    case "lead.silent_for": {
      const c = configDoSilencio(extra);
      const limite = c ? antes(c.dias * (c.unidade === "horas" ? 3_600_000 : DIA_MS)) : antes(0);
      return {
        pagina: daConversa((q) => q),
        condicoes,
        tambem: (x) => {
          if (x.lead?.status !== "open") return false;
          if (c?.pipeline_id && x.lead.pipeline_id !== c.pipeline_id) return false;
          const conversa = (x.event?.conversa ?? {}) as Linha;
          const entrou = Date.parse(String(conversa.last_inbound_at));
          const saiu = Date.parse(String(conversa.last_outbound_at));
          const fim = Date.parse(limite);
          const velha = (t: number) => Number.isFinite(t) && t <= fim;
          switch (c?.direcao) {
            case "da_equipe":
              return velha(saiu);
            case "do_cliente":
              return velha(entrou);
            case "sem_atendimento":
              return velha(entrou) && !(saiu > entrou);
            default:
              return velha(Date.parse(String(conversa.last_message_at)));
          }
        },
      };
    }
    case "lead.date_field_due": {
      const c = configDoGatilhoDeData(extra);
      const hoje = diaDaEmpresa(agora, await fusoDaEmpresa(admin, organizationId));
      const alvo = c ? new Date(Date.parse(hoje) + c.dias * DIA_MS).toISOString().slice(0, 10) : "";
      return {
        pagina: doNegocio((q) =>
          c ? q.eq("status", "open").eq("pipeline_id", c.pipeline_id) : q.eq("status", "open"),
        ),
        condicoes,
        tambem: (x) =>
          !!c &&
          String((x.lead?.custom_fields as Linha | null)?.[c.campo] ?? "").slice(0, 10) === alvo,
      };
    }
    case "lead.tag_added":
    case "contact.tag_added": {
      const c = condicoes.find((x) => x.field === "event.added_tags" && x.op !== "neq");
      const tags = c ? (c.values ?? [c.value]).flatMap((t) => [t, minusculas(t)]) : null;
      const comTag = (q: Q) => (tags ? q.overlaps("tags", tags) : q.not("tags", "eq", "{}"));
      const pessoas = daPessoa(comTag);
      const negocios = doNegocio(comTag);
      return {
        // A tag pode estar na pessoa ou só no negócio: as duas listas, sem repetir ninguém.
        pagina: async (de, ate) =>
          (await Promise.all([pessoas(de, ate), negocios(de, ate)])).flat().map((x) => ({
            ...x,
            event: {
              ...x.event,
              added_tags: [x.contact, x.lead].flatMap((l) => (l?.tags as string[] | null) ?? []),
            },
          })),
        condicoes,
      };
    }
    case "contact.inactive":
    case "contact.in_list": {
      const ids = await quemSeEncaixa(admin, organizationId, evento, extra, agora);
      return {
        // Uma página só, até 500 pessoas: o bastante para testar e executar à mão (o relógio pega todas).
        pagina: async (de) => {
          const achados: Candidato[] = [];
          for (let i = 0; de === 0 && i < Math.min(ids.length, 500); i += 100) {
            const lote = ids.slice(i, i + 100);
            achados.push(...(await daPessoa((q) => q.in("id", lote))(0, lote.length - 1)));
          }
          return achados;
        },
        condicoes,
      };
    }
    case "contact.birthday": {
      const [, mes, dia] = diaDaEmpresa(agora, await fusoDaEmpresa(admin, organizationId))
        .split("-")
        .map(Number) as [number, number, number];
      return { pagina: daPessoa((q) => q.eq("birthday_md", mes * 100 + dia)), condicoes };
    }
    case "message.received":
    case "message.failed":
      return {
        pagina: daConversa((q) => q.not("last_inbound_at", "is", null)),
        condicoes,
        aproximado: evento === "message.failed" || condicoes.length > 0,
      };
    case "appointment.upcoming":
      return {
        pagina: daAgenda((q) =>
          q.in("status", ["pending", "confirmed"]).gt("starts_at", agora.toISOString()),
        ),
        condicoes,
        aproximado: true,
      };
    case "appointment.created":
      return { pagina: daAgenda((q) => q), condicoes };
    case "appointment.rescheduled":
      return { pagina: daAgenda((q) => q.not("rescheduled_at", "is", null)), condicoes };
    default: {
      const situacao = evento.replace("appointment.", "");
      return { pagina: daAgenda((q) => q.eq("status", situacao)), condicoes };
    }
  }
}

const minusculas = (t: string) => t.toLowerCase();

async function fusoDaEmpresa(admin: SupabaseClient, organizationId: string): Promise<string> {
  const { data } = await admin
    .from("organizations")
    .select("timezone")
    .eq("id", organizationId)
    .maybeSingle();
  return (data as { timezone?: string | null } | null)?.timezone ?? "America/Sao_Paulo";
}

function diaDaEmpresa(agora: Date, fuso: string): string {
  const p = partesNoFuso(agora, fuso);
  return `${p.ano}-${String(p.mes).padStart(2, "0")}-${String(p.dia).padStart(2, "0")}`;
}

async function quemSeEncaixa(
  admin: SupabaseClient,
  organizationId: string,
  evento: string,
  bruto: unknown,
  agora: Date,
): Promise<string[]> {
  const g = lerGatilhoDeClientes(evento, bruto);
  if (!g) return [];
  if (evento === GATILHO_DA_LISTA && g.lista_id) {
    const lista = await lerLista(admin, organizationId, g.lista_id);
    if (!lista) return [];
    return (await clientesDaLista(admin, organizationId, lista, agora)).map((c) => c.id);
  }
  const todos = await lerClientes(admin, organizationId, agora);
  return (await comCampanhas(admin, organizationId, todos, [g.filtro]))
    .filter((c) => passaNoFiltro(c, g.filtro, agora))
    .map((c) => c.id);
}
