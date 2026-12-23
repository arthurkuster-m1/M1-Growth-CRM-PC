import { redirect } from "next/navigation";

/** O editor é um só: links antigos de follow-up caem na automação. Quem pode ver é conferido lá. */
export default async function FollowupFlowPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/app/automacoes/${id}`);
}
