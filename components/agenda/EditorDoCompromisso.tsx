"use client";

import { useMutation } from "@tanstack/react-query";
import * as React from "react";

import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import { lerDocumento, type Documento } from "@/lib/anotacoes/documento";
import { LUGAR_DA_AGENDA } from "@/lib/anotacoes/midia/arquivos";
import { apiClient } from "@/lib/api/client";

const ESPERA_PARA_SALVAR_MS = 900;

/**
 * O EDITOR DE BLOCOS da página do compromisso. Abre pré-preenchido com o MODELO do tipo (o roteiro
 * de vendas, por exemplo) e se adapta só neste compromisso: o que se edita aqui nunca volta ao
 * modelo. Salva sozinho, um instante depois da última mudança; "Voltar ao modelo do tipo" descarta
 * as adaptações.
 *
 * O que o compromisso tinha no campo antigo de anotações entra como um bloco de texto, na primeira
 * vez, para nada do que já foi escrito sumir.
 */
export function EditorDoCompromisso({
  id,
  salvos,
  modelo,
  notasAntigas,
  podeEditar,
  aoSalvar,
}: {
  id: string;
  /** Os blocos já adaptados neste compromisso; `null` = ainda vale o modelo do tipo. */
  salvos: unknown[] | null;
  modelo: Documento;
  notasAntigas: string | null;
  podeEditar: boolean;
  aoSalvar: () => void;
}) {
  const t = useT();
  const [inicial, setInicial] = React.useState<Documento>(() => {
    if (salvos) return lerDocumento(salvos);
    const antigas = notasAntigas?.trim();
    return antigas
      ? [
          ...modelo,
          ...nosDosBlocos([
            { id: "titulo", tipo: "titulo", nivel: 2, texto: t("Anotações anteriores") },
            { id: "texto", tipo: "texto", texto: antigas },
          ]),
        ]
      : modelo;
  });
  // O editor lê o conteúdo uma vez, ao abrir: voltar ao modelo abre um editor novo.
  const [abertura, setAbertura] = React.useState(0);
  const [estado, setEstado] = React.useState<"parado" | "pendente" | "salvo">("parado");
  const espera = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pendente = React.useRef<Documento | null>(null);

  const gravar = useMutation({
    mutationFn: async (novos: Documento | null) =>
      apiClient.patch(`/api/v1/agenda/agendamentos/${id}/blocos`, { blocos: novos }),
    onSuccess: () => {
      setEstado("salvo");
      aoSalvar();
    },
    onError: (e) => {
      setEstado("parado");
      showApiError(e);
    },
  });

  const salvarPendente = () => {
    clearTimeout(espera.current);
    if (!pendente.current) return;
    gravar.mutate(pendente.current);
    pendente.current = null;
  };
  const aoSair = React.useRef(salvarPendente);
  React.useEffect(() => {
    aoSair.current = salvarPendente;
  });
  // Fechou logo depois de digitar: o que falta salvar vai agora.
  React.useEffect(() => () => aoSair.current(), []);

  const mudar = (novos: Documento) => {
    pendente.current = novos;
    setEstado("pendente");
    clearTimeout(espera.current);
    espera.current = setTimeout(() => aoSair.current(), ESPERA_PARA_SALVAR_MS);
  };

  return (
    <section data-testid="editor-do-compromisso" aria-label={t("Anotações do compromisso")}>
      {podeEditar ? (
        <div className="mb-2 flex items-center justify-between gap-2 text-xs text-text-muted">
          <span aria-live="polite">
            {estado === "pendente" || gravar.isPending
              ? t("Salvando…")
              : estado === "salvo"
                ? t("Salvo neste compromisso")
                : t("As mudanças valem só neste compromisso.")}
          </span>
          {salvos ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 rounded-lg px-2 text-xs"
              onClick={() => {
                clearTimeout(espera.current);
                pendente.current = null;
                setInicial(modelo);
                setAbertura((n) => n + 1);
                setEstado("pendente");
                gravar.mutate(null);
              }}
            >
              {t("Voltar ao modelo do tipo")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <EditorDeTexto
        key={abertura}
        inicial={inicial}
        editavel={podeEditar}
        lugar={LUGAR_DA_AGENDA}
        aoMudar={mudar}
      />
    </section>
  );
}
