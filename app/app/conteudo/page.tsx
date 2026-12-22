import { redirect } from "next/navigation";

import { gereOConteudo } from "@/lib/conteudo/pagina";

export const dynamic = "force-dynamic";

/** A entrada: a agência cai no Calendário; o cliente, no que espera o ok dele. */
export default async function ProducaoDeConteudoPage() {
  redirect((await gereOConteudo()) ? "/app/conteudo/calendario" : "/app/conteudo/aprovacao");
}
