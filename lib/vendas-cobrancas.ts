/**
 * AS COBRANÇAS DE UM CLIENTE: as parcelas previstas que já venceram ou vencem até amanhã. Viram UM
 * aviso por cliente na Central, com a lista das parcelas; é a pergunta "pagou? mudou o valor?". O
 * aviso leva às parcelas dele em Finanças › Clientes. Contas puras; quem lê e escreve no banco é
 * `atualizarCobrancas`.
 */
import { somarDias } from "@/lib/vendas-recorrentes";

export interface ParcelaACobrar {
  organization_id: string;
  contact_id: string;
  /** O nome da venda, como a tela mostra. */
  venda: string;
  due_on: string;
  amount_cents: number;
}

export interface CobrancaDoCliente {
  organization_id: string;
  contact_id: string;
  titulo: string;
  corpo: string;
  gravidade: "critical" | "warn";
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const reais = (cents: number) => BRL.format(cents / 100);
const dataBr = (iso: string) => iso.split("-").reverse().join("/");
const NO_CORPO = 6;

export function cobrancasPorCliente(
  parcelas: readonly ParcelaACobrar[],
  hoje: string,
): CobrancaDoCliente[] {
  const amanha = somarDias(hoje, 1);
  const porCliente = new Map<string, ParcelaACobrar[]>();
  for (const p of parcelas) {
    if (p.due_on > amanha) continue;
    const chave = `${p.organization_id}:${p.contact_id}`;
    porCliente.set(chave, [...(porCliente.get(chave) ?? []), p]);
  }
  return [...porCliente.values()].map((lista) => {
    const emOrdem = [...lista].sort((a, b) => a.due_on.localeCompare(b.due_on));
    const vencidas = emOrdem.filter((p) => p.due_on < hoje);
    // Havendo vencida, o título é dela; as que vencem agora continuam na lista.
    const assunto = vencidas.length > 0 ? vencidas : emOrdem;
    const varias = assunto.length > 1;
    const oQue =
      vencidas.length > 0
        ? varias
          ? "parcelas vencidas"
          : "Parcela vencida"
        : `${varias ? "parcelas vencem" : "Parcela vence"} ${assunto[0]!.due_on === hoje ? "hoje" : "amanhã"}`;
    const linhas = emOrdem.slice(0, NO_CORPO).map((p) => {
      const quando = p.due_on < hoje ? "venceu em" : "vence em";
      return `${p.venda} · ${reais(p.amount_cents)} · ${quando} ${dataBr(p.due_on)}`;
    });
    const resto = emOrdem.length - linhas.length;
    return {
      organization_id: emOrdem[0]!.organization_id,
      contact_id: emOrdem[0]!.contact_id,
      titulo: `${varias ? `${assunto.length} ` : ""}${oQue}: ${reais(assunto.reduce((s, p) => s + p.amount_cents, 0))}`,
      corpo: [
        ...linhas,
        ...(resto > 0 ? [`e mais ${resto}`] : []),
        "Confirme se o cliente pagou, ou mude o vencimento ou o valor da parcela.",
      ].join("\n"),
      gravidade: vencidas.length > 0 ? "critical" : "warn",
    };
  });
}
