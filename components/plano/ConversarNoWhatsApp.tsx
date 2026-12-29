"use client";

import { useT } from "@/hooks/i18n/useT";
import { linkDoWhatsapp } from "@/lib/leads/mensagem-de-prospeccao";
import { WhatsappLogo } from "@/lib/ui/icons";

const CLASSE = {
  card: "mt-1 flex w-full items-center gap-1.5 rounded-md px-1 py-0.5 text-left text-[11px] text-text-muted transition-colors hover:bg-muted hover:text-foreground",
  dossie:
    "mt-3 flex w-full items-center gap-2.5 rounded-md border border-border bg-muted/40 px-3 py-2 text-left text-xs font-medium transition-colors hover:border-primary/40 hover:bg-muted",
  botao:
    "inline-flex h-9 items-center gap-1.5 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-secondary",
  icone:
    "inline-flex size-7 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
} as const;

/**
 * A conversa no plano Essencial, que não tem Inbox: abre o WhatsApp da própria pessoa com o número do
 * cliente. Nos mesmos lugares e tamanhos do botão "Abrir conversa". Sem telefone, não aparece.
 */
export function ConversarNoWhatsApp({
  telefone,
  variante = "botao",
  className,
}: {
  telefone: string | null | undefined;
  variante?: keyof typeof CLASSE;
  className?: string;
}) {
  const t = useT();
  const link = linkDoWhatsapp(telefone);
  if (!link) return null;
  const rotulo = t("Conversar no WhatsApp");
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      title={rotulo}
      aria-label={rotulo}
      // O cartão do quadro é clicável e arrastável: o toque no atalho não pode abrir a ficha junto.
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={className ?? CLASSE[variante]}
    >
      <WhatsappLogo size={variante === "card" ? 12 : 16} aria-hidden />
      {variante === "icone" || className ? null : <span>WhatsApp</span>}
    </a>
  );
}
