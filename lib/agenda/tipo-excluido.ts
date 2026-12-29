/**
 * O TIPO EXCLUÍDO QUE TEM HISTÓRICO.
 *
 * Sem nada ligado a ele, excluir apaga a linha. Com compromisso ou venda, a linha fica (é dela que sai
 * "que atendimento foi esse?" no passado), mas some de toda tela: desligada e com um endereço (`slug`)
 * que nenhum tipo novo consegue ter, porque o app só gera letras, números e hífen. Assim o nome fica
 * livre para criar outro igual.
 */
const PREFIXO = "excluido:";

export const slugDeExcluido = (id: string) => `${PREFIXO}${id}`;
export const foiExcluido = (slug: string | null | undefined) => slug?.startsWith(PREFIXO) ?? false;
/** Para `.not("slug", "like", …)`. */
export const PADRAO_DE_EXCLUIDO = `${PREFIXO}%`;
