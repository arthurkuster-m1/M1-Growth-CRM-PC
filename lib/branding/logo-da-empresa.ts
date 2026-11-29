import {
  baseDoStorage,
  caminhoBateComPrefixo,
  prefixoDaOrganizacao,
  urlPublicaDoLogo,
} from "./logo";

/**
 * A URL pública da logo de uma empresa, ou `null`. O caminho vem do jsonb (`settings.branding.logo_path`,
 * livre), então só vale se estiver DENTRO do prefixo desta empresa e no formato de nome que a rota de
 * upload grava — o mesmo teste que a rota usa antes de apagar. Nunca lança: quem chama mostra as iniciais.
 */
export function urlDaLogoDaEmpresa(organizationId: string, caminho: string | null): string | null {
  if (!caminho || !caminhoBateComPrefixo(caminho, prefixoDaOrganizacao(organizationId)))
    return null;
  const base = baseDoStorage();
  return base ? urlPublicaDoLogo(caminho, base) : null;
}
