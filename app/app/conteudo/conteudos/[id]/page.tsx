import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";

import { PaginaDaPeca } from "@/components/conteudo/PaginaDaPeca";
import { HEADER_EMBUTIDO } from "@/lib/agencia/cliente-da-aba";
import { requireAuth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Peça · Produção de conteúdo" };

export default async function PecaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ de?: string | string[] }>;
}) {
  await requireAuth();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { de } = await searchParams;
  const embutido = (await headers()).get(HEADER_EMBUTIDO) === "1";
  return (
    <div className={embutido ? undefined : "p-3 sm:px-5 sm:py-5"}>
      <PaginaDaPeca key={id} id={id} de={typeof de === "string" ? de : undefined} />
    </div>
  );
}
