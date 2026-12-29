import { redirect } from "next/navigation";

/** A ficha mudou para "Meu site"; mantido por links salvos. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/app/site/${encodeURIComponent((await params).id)}`);
}
