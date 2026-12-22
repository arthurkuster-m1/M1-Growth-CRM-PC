import type { Metadata } from "next";

import { iconeDoModulo } from "@/components/marketing/icones";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { PaginaDoModulo } from "@/components/marketing/PaginaDoModulo";
import { nomeDaFase, textosDoModulo } from "@/components/marketing/textos";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { traduzir } from "@/lib/i18n/dicionario";
import { MODULO_DO_PLAYBOOK as modulo } from "@/lib/marketing/modulos";
import { modulosPublicados } from "@/lib/marketing/publicadas";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Playbook de Conteúdo" };

/** O PLAYBOOK DE CONTEÚDO: a agência escreve (ou importa de texto) e publica; o cliente lê. */
export default async function PlaybookDeConteudoPage() {
  const user = await requireAuth();
  const t = (texto: string) => traduzir(texto, user.idioma);
  const org = await resolveActiveOrg(user);
  const publicado = org ? (await modulosPublicados(org.orgId)).has(modulo.chave) : false;
  const { titulo, descricao } = textosDoModulo(t, modulo.chave)!;
  const capa = {
    titulo,
    descricao,
    superior: nomeDaFase(t, modulo.fase),
    tom: modulo.tom,
    icone: iconeDoModulo(modulo.icone, 64),
  };

  return (
    <PaginaDeMarketing {...capa} estado={publicado ? undefined : t("Em breve")}>
      <PaginaDoModulo
        {...capa}
        chave={modulo.chave}
        rotulos={{ antes: t("Antes"), depois: t("Depois"), abrirLink: t("Abrir link") }}
      />
    </PaginaDeMarketing>
  );
}
