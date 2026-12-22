"use client";

import type { ReactNode } from "react";
import { toast } from "sonner";

import { Etiqueta } from "@/components/motor/Etiqueta";
import {
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  OPCOES_DE_STATUS,
  codigoDaPeca,
  opcaoDe,
  type CanalDaPeca,
  type FormatoDaPeca,
  type PecaResumida,
  type StatusDaPeca,
} from "@/lib/conteudo/pecas";
import {
  EnvelopeSimple,
  FacebookLogo,
  Globe,
  InstagramLogo,
  LinkedinLogo,
  PinterestLogo,
  ThreadsLogo,
  TiktokLogo,
  XLogo,
  YoutubeLogo,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** As pecinhas visuais repetidas nas telas da Produção de conteúdo. */

export const CARTAO = "rounded-2xl border bg-card p-4 shadow-sm sm:p-5";
export const BOTAO =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border bg-card px-4 text-sm font-medium transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50";
export const BOTAO_PRINCIPAL =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
/** O botão no fim da fila das abas de uma tabela: no celular, só o ícone. */
export function BotaoDaBarra({
  icone,
  rotulo,
  principal,
  disabled,
  aoClicar,
}: {
  icone: ReactNode;
  rotulo: string;
  principal?: boolean;
  disabled?: boolean;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      title={rotulo}
      disabled={disabled}
      onClick={aoClicar}
      className={cn(
        principal ? BOTAO_PRINCIPAL : BOTAO,
        "ml-1 max-md:w-11 max-md:px-0 md:h-9 md:min-h-9 md:px-3",
      )}
    >
      {icone}
      <span className="whitespace-nowrap max-md:sr-only">{rotulo}</span>
    </button>
  );
}
/** 16px no celular (menos que isso o iPhone dá zoom na página ao tocar). */
export const CAMPO =
  "min-h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base outline-hidden focus:border-primary disabled:opacity-60 md:text-sm";

const ICONES = {
  instagram: InstagramLogo,
  facebook: FacebookLogo,
  tiktok: TiktokLogo,
  youtube: YoutubeLogo,
  linkedin: LinkedinLogo,
  threads: ThreadsLogo,
  x: XLogo,
  pinterest: PinterestLogo,
  blog: Globe,
  email: EnvelopeSimple,
} satisfies Record<CanalDaPeca, unknown>;

export function IconeDoCanal({ canal, tamanho = 16 }: { canal: CanalDaPeca; tamanho?: number }) {
  const Icone = ICONES[canal];
  return <Icone size={tamanho} aria-hidden className="shrink-0" />;
}

export function EtiquetaDoStatus({ status }: { status: StatusDaPeca }) {
  const o = opcaoDe(OPCOES_DE_STATUS, status)!;
  return (
    <Etiqueta ponto cor={o.cor}>
      {o.rotulo}
    </Etiqueta>
  );
}

export async function copiarTexto(texto: string, aviso: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(aviso);
  } catch {
    toast.error("O navegador não deixou copiar.");
  }
}

/** O ID da peça ("VC-0014"). Um toque copia, para mandar a alguém ou procurar depois. */
export function IdDaPeca({
  peca,
  className,
}: {
  peca: Pick<PecaResumida, "numero" | "formato">;
  className?: string;
}) {
  const codigo = codigoDaPeca(peca);
  return (
    <button
      type="button"
      title="Copiar o ID"
      aria-label={`Copiar o ID ${codigo}`}
      onClick={() => void copiarTexto(codigo, `${codigo} copiado.`)}
      className={cn(
        "shrink-0 rounded-md bg-secondary px-1.5 py-0.5 font-mono text-xs whitespace-nowrap text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      {codigo}
    </button>
  );
}

/** Formato e redes numa linha só: "Carrossel · Instagram, Facebook". */
export function ResumoDaPeca({
  formato,
  canais,
  className,
}: {
  formato: FormatoDaPeca | null;
  canais: readonly CanalDaPeca[];
  className?: string;
}) {
  const f = opcaoDe(OPCOES_DE_FORMATO, formato);
  if (!f && canais.length === 0) return null;
  return (
    <span className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", className)}>
      {f ? <span>{f.rotulo}</span> : null}
      {canais.map((c) => (
        <span key={c} className="inline-flex items-center gap-1">
          <IconeDoCanal canal={c} />
          {opcaoDe(OPCOES_DE_CANAL, c)?.rotulo}
        </span>
      ))}
    </span>
  );
}

/** Carregando, vazio e erro: sempre dentro de um cartão, nunca texto solto no fundo da página. */
export function CartaoVazio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className={cn(CARTAO, "flex flex-col items-center gap-2 py-10 text-center")}>
      <p className="text-base font-semibold">{titulo}</p>
      {children ? <div className="max-w-md text-sm text-muted-foreground">{children}</div> : null}
    </div>
  );
}

export function CartaoCarregando() {
  return (
    <div className={CARTAO} aria-busy="true" aria-label="Carregando">
      <div className="h-32 animate-pulse rounded-xl bg-secondary" />
    </div>
  );
}

export function CartaoDeErro({ erro, aoTentar }: { erro: unknown; aoTentar: () => void }) {
  const mensagem = erro instanceof Error && erro.message ? erro.message : "Algo deu errado.";
  return (
    <div role="alert" className={cn(CARTAO, "flex flex-col items-center gap-3 py-8 text-center")}>
      <p className="text-base font-semibold">Não deu para carregar</p>
      <p className="max-w-md text-sm text-muted-foreground">{mensagem}</p>
      <button type="button" onClick={aoTentar} className={BOTAO}>
        Tentar de novo
      </button>
    </div>
  );
}

const DIA_LONGO = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
export const diaPorExtenso = (dia: string) => DIA_LONGO.format(new Date(`${dia}T12:00:00Z`));
const DIA_CURTO = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
export const diaCurto = (dia: string) => DIA_CURTO.format(new Date(`${dia}T12:00:00Z`));

export const inteiro = (n: number) => n.toLocaleString("pt-BR");
export const porcento = (n: number | null) =>
  n === null
    ? "—"
    : n.toLocaleString("pt-BR", {
        style: "percent",
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
