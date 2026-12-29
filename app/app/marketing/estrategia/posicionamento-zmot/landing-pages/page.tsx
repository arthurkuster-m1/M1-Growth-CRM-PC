import { redirect } from "next/navigation";

/** A central de landing pages virou "Meu site"; mantido por links salvos. */
export default function Page() {
  redirect("/app/site");
}
