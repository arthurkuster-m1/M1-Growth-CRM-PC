/** As colunas da tabela de clientes de uma lista, e a linha que o servidor devolve. */
export const COLUNAS_DA_LISTA = [
  ["telefone", "Telefone"],
  ["funil", "Funil"],
  ["etapa", "Etapa do funil"],
  ["responsavel", "Responsável"],
  ["compras", "Compras"],
  ["total_gasto", "Total gasto"],
  ["ultima_compra", "Última compra"],
  ["ultima_mensagem", "Última mensagem"],
  ["ultimo_atendimento", "Último atendimento"],
  ["proximo_horario", "Próximo horário"],
  ["tags", "Tags"],
  ["email", "E-mail"],
  ["cadastro", "Cadastrado em"],
  ["origem", "Origem"],
  ["campanha", "Campanha"],
] as const;

export type ColunaDaLista = (typeof COLUNAS_DA_LISTA)[number][0];
export const COLUNAS_PADRAO: ColunaDaLista[] = ["telefone", "funil", "etapa"];

export interface LinhaDaTabela {
  id: string;
  nome: string;
  valores: Record<ColunaDaLista, string>;
}
