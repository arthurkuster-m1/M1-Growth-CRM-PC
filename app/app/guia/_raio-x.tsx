"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useEditarRaioX, useRaioXDoGuia } from "@/hooks/guia/useRaioXDoGuia";
import { raioXTemDados, type CampoDoRaioX } from "@/lib/guia/raio-x";
import { desfazerUltimo, registrarDesfazer } from "@/lib/motor/desfazer";
import { cn } from "@/lib/utils";

const ORIGEM = {
  manual: {
    rotulo: "Editado à mão",
    classe: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
  },
  respostas: { rotulo: "Automático", classe: "bg-success-bg text-success-fg" },
  vazio: { rotulo: "Sem dado", classe: "bg-secondary text-muted-foreground" },
} as const;

function Linha({
  c,
  editavel,
  ocupado,
  onSalvar,
}: {
  c: CampoDoRaioX;
  editavel: boolean;
  ocupado: boolean;
  onSalvar: (texto: string | null) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(c.valor ?? "");
  const o = ORIGEM[c.origem];
  const id = `raio-x-${c.chave}`;

  return (
    <li className="grid gap-1.5 rounded-xl border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={editando ? id : undefined} className="text-base font-medium sm:text-sm">
          {c.rotulo}
        </label>
        <span className={cn("rounded-full px-2.5 py-0.5 text-sm font-medium sm:text-xs", o.classe)}>
          {o.rotulo}
        </span>
      </div>
      {editando ? (
        <>
          <textarea
            id={id}
            rows={4}
            className="min-h-12 w-full rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            value={texto}
            maxLength={4000}
            onChange={(e) => setTexto(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={ocupado || texto.trim() === ""}
              onClick={async () => {
                await onSalvar(texto.trim());
                setEditando(false);
              }}
              className="min-h-11 rounded-xl bg-primary px-4 py-2 text-base font-medium text-primary-foreground disabled:opacity-50 sm:text-sm"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={() => {
                setTexto(c.valor ?? "");
                setEditando(false);
              }}
              className="min-h-11 rounded-xl border px-4 py-2 text-base font-medium sm:text-sm"
            >
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <>
          <p
            className={cn(
              "text-base whitespace-pre-line sm:text-sm",
              !c.valor && "text-muted-foreground",
            )}
          >
            {c.valor ?? "Não informado. Responda nas perguntas iniciais ou escreva aqui."}
          </p>
          {editavel ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setTexto(c.valor ?? "");
                  setEditando(true);
                }}
                className="text-sm font-medium text-primary hover:underline sm:text-xs"
              >
                Editar
              </button>
              {c.origem === "manual" ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void onSalvar(null)}
                  className="text-sm font-medium text-primary hover:underline sm:text-xs"
                >
                  Voltar ao automático
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}

/**
 * O RAIO-X DO CLIENTE (docs/PLANO-TRILHA-FASE-0-E-1-M1.md): os 13 dados brutos que a IA precisa,
 * montados das respostas da Fase 0 e editáveis à mão. Vai no Dossiê, então em todos os prompts.
 * O texto editado nunca é sobrescrito; "Voltar ao automático" apaga a edição.
 */
export function RaioXDoCliente() {
  const q = useRaioXDoGuia();
  const editar = useEditarRaioX();

  if (q.isLoading) return <div className="h-24 animate-pulse rounded-2xl bg-secondary" aria-busy />;
  if (q.isError || !q.data) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-warning/30 bg-warning-bg px-4 py-3 text-base text-warning-fg sm:text-sm"
      >
        Não foi possível carregar o Raio-X do cliente.
      </p>
    );
  }
  const { campos, disponivel } = q.data;

  async function salvar(c: CampoDoRaioX, texto: string | null) {
    const antes = c.manual;
    try {
      await editar.mutateAsync({ campo: c.chave, texto });
      registrarDesfazer({
        rotulo: c.rotulo,
        desfazer: () => editar.mutateAsync({ campo: c.chave, texto: antes }),
      });
      toast.success(texto === null ? "Voltou ao texto automático." : "Campo salvo.", {
        action: { label: "Desfazer", onClick: () => void desfazerUltimo() },
      });
    } catch {
      toast.error("Não foi possível salvar o campo.");
    }
  }

  return (
    <section
      aria-label="Raio-X do cliente"
      className="grid gap-3 rounded-2xl border bg-card p-4 shadow-sm"
    >
      <div className="grid gap-1">
        <h2 className="text-base font-semibold">Raio-X do cliente</h2>
        <p className="text-base text-muted-foreground sm:text-sm">
          Os dados brutos que a IA lê para escrever os estudos. Saem das perguntas iniciais; corrija
          à mão o que precisar, e o que você escrever não é sobrescrito.
        </p>
      </div>
      {!raioXTemDados(campos) ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-muted-foreground sm:text-xs">
          Ainda sem respostas. Preencha as perguntas iniciais ou escreva direto nos campos.
        </p>
      ) : null}
      {!disponivel ? (
        <p className="rounded-xl bg-warning-bg px-4 py-3 text-sm text-warning-fg sm:text-xs">
          Para editar à mão, o banco precisa da migration 0711. O Raio-X automático já funciona.
        </p>
      ) : null}
      <ul className="grid gap-2">
        {campos.map((c) => (
          <Linha
            key={`${c.chave}-${c.valor ?? ""}`}
            c={c}
            editavel={disponivel}
            ocupado={editar.isPending}
            onSalvar={(texto) => salvar(c, texto)}
          />
        ))}
      </ul>
    </section>
  );
}
