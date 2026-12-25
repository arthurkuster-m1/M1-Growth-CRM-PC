/**
 * GET /api/v1/financas/clientes — as vendas com parcelas de todos os clientes (gerente ou acima):
 * o que já entrou, o que está previsto e o que venceu, mais as entradas avulsas ligadas a um cliente
 * (as que vieram de venda já estão nas parcelas e não se repetem). Gravar é nas rotas da venda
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
  COLUNAS_DO_LANCAMENTO_0742,
  autorizarFinancas,
  comColunasNovas,
  lerTodas,
  semColuna,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import type { Lancamento } from "@/lib/financas/tipos";
import { nomeDaVenda } from "@/lib/vendas";

export const dynamic = "force-dynamic";

const COLUNAS =
  "id, contact_id, title, nome_da_venda, status, is_recurring, recurrence_active, payment_method, notes, " +
  "contato:contacts!inner(name, display_name, phone_number), " +
  "itens:crm_sale_items(product_name, position), " +
  "parcelas:crm_sale_payments!inner(id, number, due_on, paid_on, amount_cents, status, forma)";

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
  contato: { name: string | null; display_name: string | null; phone_number: string | null };
  itens: Array<{ product_name: string | null; position: number | null }>;
  parcelas: Array<Omit<ParcelaDaCarteira, "amount_cents"> & { amount_cents: number | string }>;
}

export async function GET(): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;

  type Entrada = Lancamento & { contact_id: string };
  const [{ data, error }, avulsas] = await Promise.all([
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
          .select(COLUNAS_DO_LANCAMENTO_0742)
          .eq("organization_id", orgId)
          .eq("tipo", "entrada")
          .neq("origem", "venda")
          .not("contact_id", "is", null)
          .order("data")
          .order("id")
          .range(de, ate) as unknown as PromiseLike<{ data: Entrada[] | null; error: null }>,
    ),
  ]);
  if (error) return respostaDeErroDoBanco(error, requestId, "clientes");
  // Sem a 0742 ainda não há entrada ligada a cliente: a tela segue só com as vendas.
  if (avulsas.error && !semColuna(avulsas.error))
    return respostaDeErroDoBanco(avulsas.error, requestId, "clientes.avulsas");

  const pessoa = (c: Linha["contato"] | null | undefined) => {
    const telefone = phoneForDisplay(c?.phone_number) || null;
    return { cliente: nomeDoContato(c) ?? telefone ?? "Cliente sem nome", telefone };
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
      ...pessoa(l.contato),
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
    (avulsas.error ? [] : avulsas.data).map((e) => ({
      ...e,
      valor_cents: Number(e.valor_cents) || 0,
      ...pessoa(e.contato),
    })),
  );
  return ok({ vendas: [...vendas, ...outras] }, { requestId });
}
