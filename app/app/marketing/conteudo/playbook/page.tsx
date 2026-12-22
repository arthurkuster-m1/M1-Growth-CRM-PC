import { redirect } from "next/navigation";

/** O Playbook mudou de endereço. Mantido por links salvos. */
export default function PlaybookAntigoPage() {
  redirect("/app/conteudo/playbook");
}
