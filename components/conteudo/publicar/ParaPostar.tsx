"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CARTAO,
  IconeDoCanal,
  copiarTexto,
} from "@/components/conteudo/Pecas";
import { apiClient } from "@/lib/api/client";
import { codigoDaPeca, OPCOES_DE_CANAL, opcaoDe } from "@/lib/conteudo/pecas";
import type { FilaDePostagem, PecaDaFila } from "@/lib/conteudo/publicar";
import { baseDasImagensDaPeca } from "@/components/conteudo/ConteudoDaPeca";
import { Check, Copy, DownloadSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const dia = (data: string) =>
  new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });

const GRUPOS: ReadonlyArray<readonly [keyof FilaDePostagem, string]> = [
  ["atrasadas", "Atrasadas"],
  ["hoje", "Hoje"],
  ["proximas", "Próximos 7 dias"],
];

export function ParaPostar() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["conteudo", "publicar"],
    queryFn: () =>
      apiClient.get<{ data: { fila: FilaDePostagem; org_id: string } }>(
        "/api/v1/marketing/conteudo/publicar",
      ),
    refetchOnWindowFocus: true,
  });
  if (isLoading)
    return (
      <section className={CARTAO} aria-busy="true">
        <div className="h-24 animate-pulse rounded-xl bg-secondary" />
      </section>
    );
  if (error || !data)
    return (
      <section role="alert" className={cn(CARTAO, "grid justify-items-start gap-2 text-sm")}>
        <p className="text-error-fg">{error?.message ?? "Erro ao carregar o que falta postar."}</p>
        <button type="button" className={BOTAO} onClick={() => void refetch()}>
          Tentar de novo
        </button>
      </section>
    );
  const { fila, org_id } = data.data;
  if (GRUPOS.every(([g]) => fila[g].length === 0))
    return (
      <section className={CARTAO}>
        <p className="text-sm text-muted-foreground">
          Nada para postar até os próximos 7 dias. Entram aqui as peças aprovadas que têm data.
        </p>
      </section>
    );
  return (
    <div className="grid grid-cols-1 gap-4">
      {GRUPOS.filter(([g]) => fila[g].length > 0).map(([grupo, titulo]) => (
        <section key={grupo} aria-label={titulo} className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
          <h2 className={cn("text-base font-semibold", grupo === "atrasadas" && "text-error-fg")}>
            {titulo} ({fila[grupo].length})
          </h2>
          {fila[grupo].map((p) => (
            <Item key={p.id} peca={p} orgId={org_id} />
          ))}
        </section>
      ))}
    </div>
  );
}

function Item({ peca, orgId }: { peca: PecaDaFila; orgId: string }) {
  const imagens = peca.criativos.flatMap((c) => (c.tipo === "imagem" ? [c] : []));
  const videos = peca.criativos.flatMap((c) => (c.tipo === "video" ? [c] : []));
  return (
    <article className="grid grid-cols-1 gap-3 rounded-xl border p-3">
      <div>
        <h3 className="text-base font-medium [overflow-wrap:anywhere]">{peca.titulo}</h3>
        <p className="text-sm text-muted-foreground">
          {codigoDaPeca(peca)} · {dia(peca.data_prevista)}
          {peca.hora ? ` às ${peca.hora}` : " · sem hora"}
        </p>
      </div>
      {peca.canais.length > 0 ? (
        <ul className="flex flex-wrap gap-2 text-sm">
          {peca.canais.map((c) => {
            const feito = peca.postadas.includes(c);
            return (
              <li
                key={c}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1",
                  feito && "border-transparent bg-success-bg text-success-fg",
                )}
              >
                <IconeDoCanal canal={c} />
                {opcaoDe(OPCOES_DE_CANAL, c)?.rotulo}
                {feito ? <Check size={14} weight="bold" aria-label="já postado" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        {peca.legenda ? (
          <button
            type="button"
            className={BOTAO}
            onClick={() => void copiarTexto(peca.legenda!, "Legenda copiada.")}
          >
            <Copy size={16} aria-hidden />
            Copiar legenda
          </button>
        ) : null}
        {imagens.map((c, i) => (
          <a
            key={c.id}
            href={`${baseDasImagensDaPeca(orgId)}${c.arquivo}`}
            download={c.arquivo}
            className={BOTAO}
          >
            <DownloadSimple size={16} aria-hidden />
            Baixar imagem{imagens.length > 1 ? ` ${i + 1}` : ""}
          </a>
        ))}
        {videos.map((c, i) => (
          <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer" className={BOTAO}>
            Abrir vídeo{videos.length > 1 ? ` ${i + 1}` : ""}
          </a>
        ))}
        <Link href={`/app/conteudo/conteudos/${peca.id}`} className={BOTAO_PRINCIPAL}>
          Abrir e colar o link
        </Link>
      </div>
    </article>
  );
}
