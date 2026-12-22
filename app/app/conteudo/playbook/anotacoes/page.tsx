import type { Metadata } from "next";
import Link from "next/link";

import { iconeDoModulo } from "@/components/marketing/icones";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { PaginaDoModulo } from "@/components/marketing/PaginaDoModulo";
import { textosDoModulo } from "@/components/marketing/textos";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { exigirGestaoDoConteudo } from "@/lib/conteudo/pagina";
import { traduzir } from "@/lib/i18n/dicionario";
import { MODULO_DO_PLAYBOOK as modulo } from "@/lib/marketing/modulos";
import { modulosPublicados } from "@/lib/marketing/publicadas";
import { CaretLeft } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Anotações do Playbook antigo" };

/** O Playbook em texto, de antes dos cadastros: guardado para a agência reler. */
export default async function AnotacoesDoPlaybookPage() {
  await exigirGestaoDoConteudo();
  const user = await requireAuth();
  const t = (texto: string) => traduzir(texto, user.idioma);
  const org = await resolveActiveOrg(user);
  const publicado = org ? (await modulosPublicados(org.orgId)).has(modulo.chave) : false;
  const { descricao } = textosDoModulo(t, modulo.chave)!;
  const capa = {
    titulo: "Anotações do Playbook antigo",
    descricao,
    superior: "Produção de conteúdo",
    tom: modulo.tom,
    icone: iconeDoModulo(modulo.icone, 64),
  };

  return (
    <PaginaDeMarketing {...capa} estado={publicado ? undefined : t("Em breve")}>
      <Link
        href="/app/conteudo/playbook"
        className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-xl border bg-card px-4 text-sm font-medium hover:bg-secondary"
      >
        <CaretLeft size={16} aria-hidden />
        Playbook
      </Link>
      <PaginaDoModulo
        {...capa}
        chave={modulo.chave}
        rotulos={{ antes: t("Antes"), depois: t("Depois"), abrirLink: t("Abrir link") }}
      />
    </PaginaDeMarketing>
  );
}
