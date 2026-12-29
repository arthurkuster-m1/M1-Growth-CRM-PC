"use client";

import { useState } from "react";

import { BOTAO, CAMPO, copiarTexto } from "@/components/conteudo/Pecas";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { estiloDe } from "@/lib/marketing/estilos-de-lp";
import {
  ETAPAS_DO_PROMPT,
  type EtapaDoPrompt,
  type PaginaCompleta,
  type PromptDaPagina,
} from "@/lib/marketing/landing-pages-central";
import { MODELOS_DE_PROMPT, ROTULO_DA_ETAPA } from "@/lib/marketing/landing-pages-modelos";
import { randomId } from "@/lib/random-id";
import { CaretDown, CaretRight, Copy, Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const LIMITE = 100;

/** OS PROMPTS E CÓDIGOS da página: os prontos (já com o que está na ficha) e os que a pessoa guarda. */
export function PromptsDaLp({
  pagina,
  podeEditar,
  aoMudar,
  aoEscolherEstilo,
}: {
  /** A ficha como está na tela agora: os prompts prontos usam o que já foi escrito. */
  pagina: PaginaCompleta & { recebe_leads?: string | null };
  podeEditar: boolean;
  aoMudar: (prompts: PromptDaPagina[]) => void;
  /** Leva à escolha do estilo, na aba Planejar. */
  aoEscolherEstilo: () => void;
}) {
  const { prompts } = pagina;
  const estilo = estiloDe(pagina.tecnico.estilo);
  const [aberto, setAberto] = useState<string | null>(null);
  const { confirmar, dialogo } = useConfirmar();
  const cheio = prompts.length >= LIMITE;

  function guardar(novo: Omit<PromptDaPagina, "id">) {
    const id = randomId();
    aoMudar([{ id, ...novo }, ...prompts]);
    setAberto(id);
  }
  const mudar = (id: string, patch: Partial<PromptDaPagina>) =>
    aoMudar(prompts.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  async function apagar(p: PromptDaPagina) {
    if (p.texto.trim() && !(await confirmar(`Apagar "${p.titulo || "sem título"}"?`, "Apagar")))
      return;
    aoMudar(prompts.filter((x) => x.id !== p.id));
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <section className="grid grid-cols-1 gap-3">
        <div>
          <h3 className="text-base font-semibold">Prompts prontos</h3>
          <p className="text-sm text-muted-foreground">
            Já vêm com o nome, o objetivo e as seções desta página. Copie para usar no Claude, ou
            guarde abaixo para adaptar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary/60 p-3">
          <p className="min-w-0 flex-1 basis-56 text-sm">
            {estilo ? (
              <>
                Estes prompts pedem uma página no estilo <strong>{estilo.rotulo}</strong>. Os que
                você já guardou abaixo não mudam.
              </>
            ) : (
              "Escolha o estilo do site para os prompts já dizerem como construir."
            )}
          </p>
          {podeEditar ? (
            <button type="button" onClick={aoEscolherEstilo} className={BOTAO}>
              {estilo ? "Trocar o estilo" : "Escolher o estilo"}
            </button>
          ) : null}
        </div>
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
          {MODELOS_DE_PROMPT.map((m) => (
            <li
              key={m.id}
              className="grid content-between gap-3 rounded-2xl border bg-background p-4"
            >
              <div>
                <p className="text-sm text-muted-foreground">{ROTULO_DA_ETAPA[m.etapa]}</p>
                <p className="text-sm font-semibold">{m.titulo}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void copiarTexto(m.montar(pagina), "Prompt copiado.")}
                  className={BOTAO}
                >
                  <Copy size={16} aria-hidden />
                  Copiar
                </button>
                <button
                  type="button"
                  disabled={!podeEditar || cheio}
                  onClick={() =>
                    guardar({
                      tipo: "prompt",
                      etapa: m.etapa,
                      titulo: m.titulo,
                      texto: m.montar(pagina),
                    })
                  }
                  className={BOTAO}
                >
                  Guardar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid grid-cols-1 gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-base font-semibold">Guardados nesta página</h3>
          {podeEditar && !cheio
            ? (["prompt", "codigo"] as const).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => guardar({ tipo, etapa: "outro", titulo: "", texto: "" })}
                  className={BOTAO}
                >
                  <Plus size={16} aria-hidden />
                  {tipo === "prompt" ? "Prompt" : "Código"}
                </button>
              ))
            : null}
        </div>
        {prompts.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
            Nada guardado ainda. Guarde aqui os prompts que funcionaram e os códigos da página. Não
            coloque senhas nem chaves de acesso.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-2">
            {prompts.map((p) => {
              const estaAberto = aberto === p.id;
              const Seta = estaAberto ? CaretDown : CaretRight;
              return (
                <li key={p.id} className="rounded-2xl border bg-background">
                  <div className="flex items-center gap-1 p-1.5">
                    <button
                      type="button"
                      aria-expanded={estaAberto}
                      onClick={() => setAberto(estaAberto ? null : p.id)}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2 text-left"
                    >
                      <Seta size={16} aria-hidden className="shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {p.titulo || "Sem título"}
                      </span>
                      <Etiqueta cor={p.tipo === "codigo" ? "blue" : "purple"}>
                        {p.tipo === "codigo" ? "Código" : ROTULO_DA_ETAPA[p.etapa]}
                      </Etiqueta>
                    </button>
                    <button
                      type="button"
                      aria-label={`Copiar ${p.titulo || "sem título"}`}
                      disabled={!p.texto}
                      onClick={() => void copiarTexto(p.texto, "Copiado.")}
                      className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30"
                    >
                      <Copy size={16} aria-hidden />
                    </button>
                    {podeEditar ? (
                      <button
                        type="button"
                        aria-label={`Apagar ${p.titulo || "sem título"}`}
                        onClick={() => void apagar(p)}
                        className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-secondary hover:text-error-fg"
                      >
                        <Trash size={16} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                  {estaAberto ? (
                    <div className="grid grid-cols-1 gap-4 border-t p-4">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="grid gap-1.5 text-sm font-medium">
                          Título
                          <input
                            value={p.titulo}
                            maxLength={200}
                            disabled={!podeEditar}
                            onChange={(e) => mudar(p.id, { titulo: e.target.value })}
                            className={cn(CAMPO, "font-normal")}
                          />
                        </label>
                        <div className="grid gap-1.5">
                          <span className="text-sm font-medium">Etapa</span>
                          <SelectDoApp
                            aria-label="Etapa"
                            className={CAMPO}
                            disabled={!podeEditar}
                            value={p.etapa}
                            onChange={(e) =>
                              mudar(p.id, { etapa: e.target.value as EtapaDoPrompt })
                            }
                          >
                            {ETAPAS_DO_PROMPT.map((x) => (
                              <option key={x} value={x}>
                                {ROTULO_DA_ETAPA[x]}
                              </option>
                            ))}
                          </SelectDoApp>
                        </div>
                      </div>
                      <textarea
                        value={p.texto}
                        rows={14}
                        maxLength={100_000}
                        disabled={!podeEditar}
                        spellCheck={p.tipo === "prompt"}
                        aria-label={p.tipo === "codigo" ? "Código" : "Prompt"}
                        onChange={(e) => mudar(p.id, { texto: e.target.value })}
                        className={cn(
                          CAMPO,
                          "py-2.5 leading-relaxed",
                          p.tipo === "codigo" && "font-mono",
                        )}
                      />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {dialogo}
    </div>
  );
}
