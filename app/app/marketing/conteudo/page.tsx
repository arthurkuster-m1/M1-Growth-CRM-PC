import { redirect } from "next/navigation";

/** A entrada da área de Conteúdo. Por enquanto ela só tem o Playbook, então abre direto nele. */
export default function ConteudoPage() {
  redirect("/app/marketing/conteudo/playbook");
}
