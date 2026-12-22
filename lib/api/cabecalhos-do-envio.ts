import { clienteDaAgenciaParaUrl, HEADER_CLIENTE_DA_AGENCIA } from "@/lib/agencia/cliente-da-aba";
import { HEADER_ORG_DA_ABA, orgDaAba } from "@/lib/auth/org-da-aba";

/**
 * O envio de arquivo usa `fetch` puro (o `apiClient` só manda JSON): estes são os cabeçalhos que ele
 * carimbaria. A empresa da aba, para o servidor recusar se a sessão trocou de empresa em outra aba; e
 * o cliente do Modo agência, senão o arquivo iria parar na empresa da agência.
 */
export function cabecalhosDoEnvio(url: string): Record<string, string> {
  const aba = orgDaAba()?.orgId;
  const cliente = clienteDaAgenciaParaUrl(url);
  return {
    ...(aba ? { [HEADER_ORG_DA_ABA]: aba } : {}),
    ...(cliente ? { [HEADER_CLIENTE_DA_AGENCIA]: cliente } : {}),
  };
}
