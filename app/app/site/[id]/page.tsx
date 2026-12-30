import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { FichaDaLp } from "@/components/marketing/lps/FichaDaLp";
import { montaOSite } from "@/lib/marketing/so-agencia";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Landing page" };

/** A ficha de uma página. Interna da agência: o cliente vê só a prévia, em "Meu site". */
export default async function LandingPagePage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await montaOSite())) redirect("/app/site");
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  return (
    <div className="p-3 sm:px-5 sm:py-5">
      <FichaDaLp key={id} id={id} />
    </div>
  );
}
