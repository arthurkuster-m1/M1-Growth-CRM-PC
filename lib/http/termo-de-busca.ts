/**
 * O texto que a pessoa digitou na busca, pronto para entrar num `.or("coluna.ilike.…")`.
 *
 * O `.or()` do PostgREST recebe uma STRING com sintaxe própria: vírgula separa condições e
 * parênteses agrupam. Texto cru ali dentro deixa quem digita acrescentar condições à consulta.
 * Entre aspas, tudo vira valor; as aspas e a barra invertida, que fechariam o valor, saem.
 */
export function contemOTermo(termo: string): string {
  return `"%${termo.trim().replace(/["\\]/g, "")}%"`;
}
