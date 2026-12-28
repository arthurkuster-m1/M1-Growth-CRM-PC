/**
 * GET /api/v1/financas/clientes — as vendas com parcelas de todos os clientes (gerente ou acima):
 * o que já entrou, o que está previsto e o que venceu, mais as entradas avulsas ligadas a um cliente
 * (as que vieram de venda já estão nas parcelas e não se repetem). De cada cliente vai também o que o
 * CRM já sabe: etiquetas, origem, responsável e o próximo horário na Agenda. Gravar é nas rotas da venda
 * (`/api/v1/vendas/parcelas/[id]`), que é onde o dinheiro mora.
 */
import { ok } from "@/lib/api/wrappers";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import {
  carteiraDasEntradas,
  type ParcelaDaCarteira,
  type VendaDaCarteira,
} from "@/lib/financas/clientes";
import {
  COLUNAS_DO_LANCAMENTO_0720,
  autorizarFinancas,
  comColunasNovas,
  lerTodas,
  semColuna,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import type { Lancamento } from "@/lib/financas/tipos";
import { chaveDoDia } from "@/lib/inicio/datas";
import { origemDoContato } from "@/lib/leads/origem-do-contato";
import { nomeDaVenda } from "@/lib/vendas";

export const dynamic = "force-dynamic";

const DO_CONTATO =
  "name, display_name, phone_number, tags, source, source_metadata, dono_user_id, ciclo_de_vida";
const COLUNAS =
  "id, contact_id, title, nome_da_venda, status, is_recurring, recurrence_active, payment_method, notes, " +
  `contato:contacts!inner(${DO_CONTATO}), ` +
  "itens:crm_sale_items(product_name, position), " +
  "parcelas:crm_sale_payments!inner(id, number, due_on, paid_on, amount_cents, status, forma)";

interface Contato {
  name: string | null;
  display_name: string | null;
  phone_number: string | null;
  tags?: string[] | null;
  source?: string | null;
  source_metadata?: Record<string, unknown> | null;
  dono_user_id?: string | null;
  ciclo_de_vida?: string | null;
}

interface Linha {
  id: string;
  contact_id: string;
  title: string | null;
  nome_da_venda: string | null;
  status: string;
  is_recurring: boolean | null;
  recurrence_active: boolean | null;
  recurrence_months?: number | null;
  payment_method: string | null;
  notes: string | null;
  contato: Contato;
  itens: Array<{ product_name: string | null; position: number | null }>;
  parcelas: Array<Omit<ParcelaDaCarteira, "amount_cents"> & { amount_cents: number | string }>;
}

export async function GET(): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;

  type Entrada = Omit<Lancamento, "contato"> & { contact_id: string; contato: Contato | null };
  type Marcado = { contact_id: string; starts_at: string };
  const [{ data, error }, avulsas, agenda, org] = await Promise.all([
    comColunasNovas(`recurrence_months, ${COLUNAS}`, COLUNAS, (colunas) =>
      lerTodas<Linha>(
        (de, ate) =>
          supabase
            .from("crm_leads")
            .select(colunas)
            .eq("organization_id", orgId)
            .order("id")
            .range(de, ate) as unknown as PromiseLike<{ data: Linha[] | null; error: null }>,
      ),
    ),
    lerTodas<Entrada>(
      (de, ate) =>
        supabase
          .from("fin_transactions")
          .select(`${COLUNAS_DO_LANCAMENTO_0720},contact_id,contato:contacts(${DO_CONTATO})`)
          .eq("organization_id", orgId)
          .eq("tipo", "entrada")
          .neq("origem", "venda")
          .not("contact_id", "is", null)
          .order("data")
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: Entrada[] | null; error: null }>,
    ),
    lerTodas<Marcado>(
      (de, ate) =>
        supabase
          .from("calendar_appointments")
          .select("contact_id, starts_at")
          .eq("organization_id", orgId)
          .in("status", ["pending", "confirmed"])
          .gte("starts_at", new Date().toISOString())
          .not("contact_id", "is", null)
          .order("starts_at")
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: Marcado[] | null; error: null }>,
    ),
    supabase.from("organizations").select("settings").eq("id", orgId).maybeSingle(),
  ]);
  if (error) return respostaDeErroDoBanco(error, requestId, "clientes");
  // Sem a 0742 ainda não há entrada ligada a cliente: a tela segue só com as vendas.
  if (avulsas.error && !semColuna(avulsas.error))
    return respostaDeErroDoBanco(avulsas.error, requestId, "clientes.avulsas");

  // Da Agenda e das configurações vêm só complementos: se falharem, a tela abre sem eles.
  const proximo = new Map<string, string>();
  for (const x of agenda.data)
    if (!proximo.has(x.contact_id))
      proximo.set(x.contact_id, chaveDoDia(new Date(x.starts_at), "America/Sao_Paulo"));
  const janela = Number(
    (org.data?.settings as Record<string, unknown> | null | undefined)?.janela_ativo_meses,
  );

  const pessoa = (id: string, c: Contato | null | undefined) => {
    const telefone = phoneForDisplay(c?.phone_number) || null;
    return {
      cliente: nomeDoContato(c) ?? telefone ?? "Cliente sem nome",
      telefone,
      perfil: {
        etiquetas: c?.tags ?? [],
        origem: origemDoContato(c?.source_metadata ?? null, c?.source ?? "").origem || null,
        responsavel_id: c?.dono_user_id ?? null,
        ativo: c?.ciclo_de_vida === "ativo",
        janela_meses: janela >= 1 && janela <= 60 ? Math.round(janela) : 6,
        proximo_agendamento: proximo.get(id) ?? null,
      },
    };
  };

  const vendas = data.map((l): VendaDaCarteira => {
    const produtos = [...l.itens]
      .sort((x, y) => (x.position ?? 0) - (y.position ?? 0))
      .map((i) => i.product_name)
      .filter(Boolean)
      .join(" + ");
    return {
      id: l.id,
      contact_id: l.contact_id,
      ...pessoa(l.contact_id, l.contato),
      nome: nomeDaVenda({ name: l.nome_da_venda ?? "", product_name: produtos || l.title || "" }),
      produtos,
      perdida: l.status === "lost",
      recorrente: l.is_recurring === true,
      recorrencia_ativa: l.recurrence_active === true,
      meses: Number(l.recurrence_months) || null,
      forma: l.payment_method || null,
      nota: l.notes?.trim() || null,
      parcelas: l.parcelas.map((p) => ({ ...p, amount_cents: Number(p.amount_cents) || 0 })),
    };
  });
  const outras = carteiraDasEntradas(
    (avulsas.error ? [] : avulsas.data).map(({ contato, ...e }) => ({
      ...e,
      // O lançamento leva do contato só o nome; o resto vai no perfil do cliente.
      contato: contato && {
        name: contato.name,
        display_name: contato.display_name,
        phone_number: contato.phone_number,
      },
      valor_cents: Number(e.valor_cents) || 0,
      ...pessoa(e.contact_id, contato),
    })),
  );
  return ok({ vendas: [...vendas, ...outras] }, { requestId });
}
