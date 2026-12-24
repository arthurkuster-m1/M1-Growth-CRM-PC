import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { FichaDaLp } from "@/components/marketing/lps/FichaDaLp";
import { exigirAgencia } from "@/lib/marketing/so-agencia";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Landing page" };

export default async function LandingPagePage({ params }: { params: Promise<{ id: string }> }) {
  await exigirAgencia();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  return (
    <div className="p-3 sm:px-5 sm:py-5">
      <FichaDaLp key={id} id={id} />
    </div>
  );
}
