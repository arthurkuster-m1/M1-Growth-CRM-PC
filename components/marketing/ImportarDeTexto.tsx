"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/hooks/i18n/useT";
import type { Bloco } from "@/lib/marketing/blocos";
import { limparRespostaDaIa, pedidoDeCorrecao } from "@/lib/marketing/resposta-da-ia";
import { lerTextoDaPagina, TEXTO_DE_EXEMPLO } from "@/lib/marketing/texto-estruturado";
import { cn } from "@/lib/utils";

type Modo = "adicionar" | "substituir";

/** O botão branco pequeno; a página da peça usa o mesmo nos botões do roteiro. */
export const BOTAO_PEQUENO =
  "inline-flex h-11 items-center justify-center rounded-xl border border-border bg-card px-3 text-sm sm:h-9 sm:text-xs font-medium text-text-muted transition-colors hover:border-primary hover:text-primary";

/**
 * IMPORTAR DE TEXTO: escrever (ou colar) a página inteira de uma vez, num texto simples, em vez de
 * preencher bloco por bloco. O formato está em `lib/marketing/texto-estruturado.ts`. O caminho de
 * volta ("Copiar a página como texto") deixa editar fora do app e colar de novo.
 *
 * Tudo ou nada: com qualquer problema nada é importado, e cada problema mostra a linha. Entrega os
 * blocos lidos; quem chama os converte para o formato em que guarda a página.
 */
export function ImportarTexto({
  quantos,
  limite,
  novoId,
  emTexto,
  aoImportar,
  aberto: abertoDeFora,
  aoMudarAberto,
}: {
  /** Quantos blocos a página já tem (0 = em branco, sem nada para copiar). */
  quantos: number;
  limite: number;
  novoId: () => string;
  emTexto: () => { texto: string; ignorados: number };
  aoImportar: (blocos: Bloco[], modo: Modo) => void;
  /** Para outra parte da tela poder abrir a janela; sem isto, ela cuida de si mesma. */
  aberto?: boolean;
  aoMudarAberto?: (aberto: boolean) => void;
}) {
  const t = useT();
  const [abertoAqui, setAbertoAqui] = useState(false);
  const aberto = abertoDeFora ?? abertoAqui;
  const setAberto = aoMudarAberto ?? setAbertoAqui;
  const [texto, setTexto] = useState("");
  const [modo, setModo] = useState<Modo>("adicionar");

  const leitura = useMemo(
    () => (texto.trim() ? lerTextoDaPagina(limparRespostaDaIa(texto), novoId) : null),
    // `novoId` é estável na tela; reler a cada digitação é o ponto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [texto],
  );
  const total =
    modo === "substituir" ? (leitura?.blocos.length ?? 0) : quantos + (leitura?.blocos.length ?? 0);
  const estoura = total > limite;
  const pode = !!leitura && leitura.problemas.length === 0 && leitura.blocos.length > 0 && !estoura;

  const importar = () => {
    if (!leitura || !pode) return;
    aoImportar(leitura.blocos, modo);
    toast.success(t("Página importada. Ctrl+Z desfaz."));
    setAberto(false);
    setTexto("");
  };

  const copiarErros = async () => {
    if (!leitura) return;
    try {
      await navigator.clipboard.writeText(pedidoDeCorrecao(texto, leitura.problemas));
      toast.success(t("Erros copiados. Cole na mesma conversa da IA e traga o texto corrigido."));
    } catch {
      toast.error(t("Não foi possível copiar."));
    }
  };

  const copiar = async () => {
    const { texto: saida, ignorados } = emTexto();
    try {
      await navigator.clipboard.writeText(saida);
      toast.success(
        ignorados
          ? `${t("Página copiada como texto.")} ${ignorados} ${t("bloco(s) sem forma em texto ficaram de fora.")}`
          : t("Página copiada como texto."),
      );
    } catch {
      toast.error(
        t("Não foi possível copiar. Use a janela de importar e cole o texto manualmente."),
      );
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={BOTAO_PEQUENO} onClick={() => setAberto(true)}>
          {t("Importar de texto")}
        </button>
        <button type="button" className={BOTAO_PEQUENO} onClick={copiar} disabled={quantos === 0}>
          {t("Copiar a página como texto")}
        </button>
      </div>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90dvh] max-w-2xl gap-3 overflow-y-auto p-5 sm:rounded-2xl">
          <DialogTitle className="text-base font-semibold">
            {t("Importar a página de um texto")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {t(
              "Cole aqui o texto estruturado. Títulos com #, listas com -, e blocos entre ::: (métricas, fluxo, cards, matriz, tabela…). Veja o exemplo.",
            )}
          </DialogDescription>

          <Textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={14}
            spellCheck={false}
            className="font-mono text-xs"
            placeholder={t("Cole o texto aqui")}
            aria-label={t("Texto estruturado da página")}
          />

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button
              type="button"
              className={BOTAO_PEQUENO}
              onClick={() => setTexto(TEXTO_DE_EXEMPLO)}
            >
              {t("Ver exemplo")}
            </button>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={modo === "adicionar"}
                onChange={() => setModo("adicionar")}
              />
              {t("Adicionar ao fim da página")}
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                checked={modo === "substituir"}
                onChange={() => setModo("substituir")}
              />
              {t("Substituir a página inteira")}
            </label>
          </div>

          {modo === "substituir" && quantos > 0 ? (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              {t("Os blocos atuais serão trocados (imagens já enviadas também). Ctrl+Z desfaz.")}
            </p>
          ) : null}

          {leitura ? (
            leitura.problemas.length > 0 ? (
              <div className="grid gap-2">
                <ul
                  role="alert"
                  className="space-y-1 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300"
                >
                  {leitura.problemas.slice(0, 12).map((p, i) => (
                    <li key={i}>
                      {t("Linha")} {p.linha}: {p.erro}
                    </li>
                  ))}
                  {leitura.problemas.length > 12 ? (
                    <li>
                      … {leitura.problemas.length - 12} {t("outros problemas")}
                    </li>
                  ) : null}
                </ul>
                <button
                  type="button"
                  className={cn(BOTAO_PEQUENO, "justify-self-start")}
                  onClick={() => void copiarErros()}
                >
                  {t("Copiar os erros para a IA corrigir")}
                </button>
              </div>
            ) : (
              <p className={cn("text-xs", estoura ? "text-red-600" : "text-text-muted")}>
                {estoura
                  ? t("A página passaria do limite de blocos.")
                  : `${leitura.blocos.length} ${t("bloco(s) prontos para importar.")}`}
              </p>
            )
          ) : null}

          <div className="flex justify-end gap-2">
            <button type="button" className={BOTAO_PEQUENO} onClick={() => setAberto(false)}>
              {t("Cancelar")}
            </button>
            <button
              type="button"
              disabled={!pode}
              onClick={importar}
              className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-white disabled:opacity-50 sm:h-9"
            >
              {t("Importar")}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
