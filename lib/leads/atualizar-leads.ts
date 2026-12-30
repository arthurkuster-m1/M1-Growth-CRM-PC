/**
 * ATUALIZAR LEADS em massa: o que cada linha da tabela muda em quem já está no CRM. Puro — a
 * conferência e a gravação usam a mesma conta, então o que a tela promete é o que acontece.
 *
 * Regras: célula vazia nunca apaga nada; tag e comentário SOMAM ao que já existe; o resto troca o
 * valor (ou, se a pessoa preferir, só preenche o que está vazio).
 */
import { phoneLookupVariants } from "@/lib/channels/phone-variants";
import { normalizarTags } from "@/lib/contacts/tag-normalizada";
import { nomeDaEtapaNormalizado } from "@/lib/leads/proxima-etapa";
import { chaveDoCampo, type LinhaDeCliente } from "@/lib/leads/planilha-de-clientes";

export interface ContatoParaAtualizar {
  id: string;
  name: string | null;
  email: string | null;
  phone_number: string | null;
  tags: string[] | null;
  custom_fields: Record<string, unknown> | null;
  birthdate: string | null;
  source_metadata: Record<string, unknown> | null;
}
export interface NegocioParaAtualizar {
  id: string;
  pipeline_id: string;
  stage_id: string;
  value_cents: number | null;
  expected_close_date: string | null;
  notes: string | null;
  source: string | null;
  source_metadata: Record<string, unknown> | null;
  demand_campaign_id: string | null;
  demand_creative_id: string | null;
  demand_landing_page_id: string | null;
  created_at: string;
  /** O valor vem dos produtos do negócio: a planilha não mexe nele. */
  temProdutos: boolean;
}
export interface EtapaDoNegocio {
  id: string;
  name: string;
  emAndamento: boolean;
}

export interface PlanoDaAtualizacao {
  /** O que muda, nas palavras da tela ("E-mail", "Etapa → Qualificado"). */
  mudancas: string[];
  avisos: string[];
  contato: Record<string, unknown>;
  negocio: Record<string, unknown>;
  etapaId: string | null;
  tagsDepois: string[] | null;
}

/** Colunas que só valem ao importar: na atualização não têm o que fazer. */
export const FORA_DA_ATUALIZACAO: readonly string[] = ["funil", "produto", "status_da_venda"];

const vazio = (v: unknown) => v === null || v === undefined || String(v).trim() === "";
const texto = (v: unknown) => (vazio(v) ? "" : String(v).trim());
const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
/** "2026-12-30 14:05" no horário de Brasília. */
const emBrasilia = (iso: string) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 16);

export function planejarAtualizacao(p: {
  linha: LinhaDeCliente;
  contato: ContatoParaAtualizar;
  negocio: NegocioParaAtualizar | null;
  /** As etapas do funil do negócio. */
  etapas: readonly EtapaDoNegocio[];
  /** `manter`: só preenche o que está vazio. */
  preenchidos: "trocar" | "manter";
  /** Telefone e e-mail que já são de OUTRO lead: não podem se repetir. */
  jaEDeOutro: { telefone: boolean; email: boolean };
  origem: { campanhaId: string | null; criativoId: string | null; paginaId: string | null };
}): PlanoDaAtualizacao {
  const { linha: l, contato: c, negocio: n } = p;
  const r: PlanoDaAtualizacao = {
    mudancas: [],
    avisos: [],
    contato: {},
    negocio: {},
    etapaId: null,
    tagsDepois: null,
  };
  /** Vale mudar? Só com valor novo, diferente do atual e permitido pela escolha da pessoa. */
  const muda = (novo: unknown, atual: unknown, igual = texto(novo) === texto(atual)) =>
    !vazio(novo) && !igual && (p.preenchidos === "trocar" || vazio(atual));

  if (muda(l.nome, c.name)) {
    r.contato.name = l.nome;
    r.mudancas.push(`Nome: ${l.nome}`);
  }
  const mesmoTelefone =
    l.telefone !== null &&
    c.phone_number !== null &&
    phoneLookupVariants(l.telefone).includes(c.phone_number);
  if (muda(l.telefone, c.phone_number, mesmoTelefone)) {
    if (p.jaEDeOutro.telefone) r.avisos.push("o telefone já é de outro lead e não foi trocado");
    else {
      r.contato.phone_number = l.telefone;
      r.mudancas.push("Telefone");
    }
  }
  if (muda(l.email, c.email, texto(l.email).toLowerCase() === texto(c.email).toLowerCase())) {
    if (p.jaEDeOutro.email) r.avisos.push("o e-mail já é de outro lead e não foi trocado");
    else {
      r.contato.email = l.email;
      r.mudancas.push(`E-mail: ${l.email}`);
    }
  }
  if (muda(l.nascimento, c.birthdate)) {
    r.contato.birthdate = l.nascimento;
    r.mudancas.push("Nascimento");
  }

  const tagsAntes = c.tags ?? [];
  const tagsDepois = normalizarTags([...tagsAntes, ...l.etiquetas]);
  if (l.etiquetas.length > 0 && tagsDepois.length > tagsAntes.length) {
    r.contato.tags = tagsDepois;
    r.tagsDepois = tagsDepois;
    r.mudancas.push(`Tags: +${tagsDepois.length - tagsAntes.length}`);
  }

  // Links e campos personalizados moram no mesmo lugar do contato.
  const campos = objeto(c.custom_fields);
  const novos: Record<string, unknown> = {};
  const rotulos: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(l.links)) {
    if (!muda(valor, campos[chave])) continue;
    novos[chave] = valor;
    r.mudancas.push("Link");
  }
  for (const [rotulo, valor] of Object.entries(l.campos)) {
    const chave = chaveDoCampo(rotulo);
    if (!muda(valor, campos[chave])) continue;
    novos[chave] = valor;
    rotulos[chave] = rotulo;
    r.mudancas.push(rotulo);
  }
  if (Object.keys(novos).length > 0) {
    r.contato.custom_fields = {
      ...campos,
      ...novos,
      ...(Object.keys(rotulos).length > 0
        ? { _rotulos: { ...objeto(campos._rotulos), ...rotulos } }
        : {}),
    };
  }

  // A origem: os nomes ficam no cadastro e no negócio; os vínculos (ids), no negócio.
  const origemAtual = objeto(objeto(c.source_metadata).origem_manual);
  const origemDoNegocio = objeto(objeto(n?.source_metadata).origem_manual);
  const manual: Record<string, unknown> = {};
  for (const [chave, rotulo, valor, vinculo] of [
    ["origem", "Origem", l.origem, null],
    ["campanha", "Campanha", l.campanha, ["demand_campaign_id", p.origem.campanhaId]],
    ["conjunto", "Conjunto", l.conjunto, null],
    ["anuncio", "Anúncio", l.anuncio, ["demand_creative_id", p.origem.criativoId]],
    ["lp", "Landing page", l.landing_page, ["demand_landing_page_id", p.origem.paginaId]],
    ["posicionamento", "Posicionamento", l.posicionamento, null],
  ] as const) {
    if (vazio(valor)) continue;
    const coluna = vinculo?.[0];
    const id = vinculo?.[1] ?? null;
    const idAtual = coluna && n ? n[coluna] : null;
    const atual =
      origemDoNegocio[chave] ??
      origemAtual[chave] ??
      (chave === "origem" ? n?.source : null) ??
      idAtual;
    const igual = texto(valor) === texto(atual) && (!id || !n || id === idAtual);
    if (!muda(valor, atual, igual)) continue;
    manual[chave] = valor;
    if (coluna && id) {
      manual[`${chave}_id`] = id;
      if (n) r.negocio[coluna] = id;
    }
    if (chave === "origem" && n) r.negocio.source = valor;
    r.mudancas.push(`${rotulo}: ${valor}`);
  }
  if (Object.keys(manual).length > 0) {
    r.contato.source_metadata = {
      ...objeto(c.source_metadata),
      origem_manual: { ...origemAtual, ...manual },
    };
    if (n) {
      r.negocio.source_metadata = {
        ...objeto(n.source_metadata),
        origem_manual: { ...origemDoNegocio, ...manual },
      };
    }
  }

  const pedeNegocio =
    l.etapa || l.valor_cents !== null || l.previsao || l.descricao || l.entrada_data;
  if (!n) {
    if (pedeNegocio) r.avisos.push("não tem negócio aberto: só o cadastro muda");
    return r;
  }

  if (l.etapa) {
    const alvo = p.etapas.find(
      (e) => nomeDaEtapaNormalizado(e.name) === nomeDaEtapaNormalizado(l.etapa!),
    );
    if (!alvo) r.avisos.push(`a etapa "${l.etapa}" não existe no funil deste lead`);
    else if (!alvo.emAndamento) {
      r.avisos.push(`"${alvo.name}" pede pagamento ou motivo: mude direto na ficha`);
    } else if (muda(alvo.id, n.stage_id)) {
      r.etapaId = alvo.id;
      r.mudancas.push(`Etapa: ${alvo.name}`);
    }
  }
  if (muda(l.valor_cents, n.value_cents || null)) {
    if (n.temProdutos) r.avisos.push("o valor vem dos produtos do negócio e não foi trocado");
    else {
      r.negocio.value_cents = l.valor_cents! > 0 ? l.valor_cents : null;
      r.mudancas.push("Valor");
    }
  }
  if (muda(l.previsao, n.expected_close_date?.slice(0, 10))) {
    r.negocio.expected_close_date = l.previsao;
    r.mudancas.push("Previsão de fechamento");
  }
  if (l.descricao && !texto(n.notes).includes(l.descricao)) {
    r.negocio.notes = [texto(n.notes), l.descricao].filter(Boolean).join("\n");
    r.mudancas.push("Observações");
  }
  if (l.entrada_iso && l.entrada_data) {
    const pedida = l.entrada_hora ? `${l.entrada_data} ${l.entrada_hora}` : l.entrada_data;
    if (muda(l.entrada_iso, n.created_at, emBrasilia(n.created_at).startsWith(pedida))) {
      r.negocio.created_at = l.entrada_iso;
      r.mudancas.push("Data de entrada");
    }
  }
  return r;
}
