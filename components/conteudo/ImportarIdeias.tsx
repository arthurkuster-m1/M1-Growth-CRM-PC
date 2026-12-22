"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { corDaLinha } from "@/components/conteudo/LinhaEditorial";
import { BOTAO, BOTAO_PRINCIPAL, CAMPO, copiarTexto } from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAcoesDasPecas, usePecas } from "@/hooks/conteudo/usePecas";
import { usePlaybook } from "@/hooks/conteudo/usePlaybook";
import { decodificarCsv } from "@/lib/contacts/csv";
import { lerIdeias, pedidoDeIdeias } from "@/lib/conteudo/importar-ideias";
import {
  MAXIMO_DE_IDEIAS,
  OPCOES_DE_FORMATO,
  OPCOES_DE_ORIGEM,
  OPCOES_DE_PRIORIDADE,
  opcaoDe,
} from "@/lib/conteudo/pecas";
import { Copy, UploadSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const TAMANHO_MAXIMO = 500_000;
const quantas = (n: number) => `${n} ${n === 1 ? "ideia" : "ideias"}`;

/** IMPORTAR IDEIAS: copia o pedido para a IA, cola a resposta, confere e guarda tudo de uma vez. */
export function ImportarIdeias({ aoFechar }: { aoFechar: () => void }) {
  const { pecas, linhas, canais } = usePecas();
  const { dados } = usePlaybook();
  const { importarIdeias } = useAcoesDasPecas();
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [comRoteiro, setComRoteiro] = useState(true);
  const lido = useMemo(
    () =>
      lerIdeias(
        texto,
        linhas,
        pecas.map((p) => p.titulo),
      ),
    [texto, linhas, pecas],
  );
  const { ideias, linhasNovas, repetidas, sobraram } = lido;

  async function abrirArquivo(arquivo: File) {
    if (arquivo.size > TAMANHO_MAXIMO) {
      toast.error("O arquivo é grande demais. Divida em partes de até 500 KB.");
      return;
    }
    const r = decodificarCsv(await arquivo.arrayBuffer());
    if ("erro" in r) toast.error("Não consegui ler esse arquivo. Use .csv, .md ou .txt.");
    else setTexto(r.texto);
  }

  async function guardar() {
    setOcupado(true);
    const n = await importarIdeias(ideias);
    setOcupado(false);
    if (n === null) return;
    toast.success(`${quantas(n)} no banco.`);
    aoFechar();
  }

  return (
    <Dialog open onOpenChange={(a) => (a ? null : aoFechar())}>
      <DialogContent className="p-4 sm:max-w-2xl sm:p-6">
        <DialogTitle>Importar ideias</DialogTitle>
        <DialogDescription>
          Copie o pedido, cole na sua IA ou no cofre e traga a resposta para cá. Ele já leva as suas
          linhas editoriais e as opções do app.
        </DialogDescription>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={comRoteiro}
            onChange={(e) => setComRoteiro(e.target.checked)}
            className="size-5 accent-primary"
          />
          Pedir já com roteiro e legenda
        </label>
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <button
            type="button"
            className={BOTAO}
            onClick={() =>
              void copiarTexto(
                pedidoDeIdeias({
                  linhas: dados?.linhas ?? linhas.map((nome) => ({ nome })),
                  canais,
                  comRoteiro,
                }),
                "Pedido copiado. Troque o que está entre [colchetes].",
              )
            }
          >
            <Copy size={16} aria-hidden />
            Copiar pedido para a IA
          </button>
          <label
            className={cn(BOTAO, "cursor-pointer focus-within:ring-2 focus-within:ring-primary/40")}
          >
            <UploadSimple size={16} aria-hidden />
            Escolher arquivo
            <input
              type="file"
              accept=".csv,.md,.txt,text/csv,text/plain,text/markdown"
              className="sr-only"
              onChange={(e) => {
                const arquivo = e.target.files?.[0];
                e.target.value = "";
                if (arquivo) void abrirArquivo(arquivo);
              }}
            />
          </label>
        </div>
        <textarea
          value={texto}
          rows={7}
          maxLength={TAMANHO_MAXIMO}
          aria-label="Resposta da IA"
          placeholder="Cole aqui a tabela da IA, ou uma lista com uma ideia por linha."
          onChange={(e) => setTexto(e.target.value)}
          className={cn(CAMPO, "py-2.5 leading-relaxed")}
        />
        {texto.trim() ? (
          <div className="grid gap-2 rounded-xl bg-secondary/50 p-3 text-sm" aria-live="polite">
            <p className="font-medium">
              {ideias.length > 0 ? `Encontrei ${quantas(ideias.length)}.` : "Nenhuma ideia nova."}
            </p>
            {repetidas > 0 ? (
              <p className="text-muted-foreground">
                {quantas(repetidas)} com título repetido {repetidas === 1 ? "fica" : "ficam"} de
                fora.
              </p>
            ) : null}
            {sobraram > 0 ? (
              <p className="text-warning-fg">
                Cabem {MAXIMO_DE_IDEIAS} por vez. {quantas(sobraram)}{" "}
                {sobraram === 1 ? "ficou" : "ficaram"} de fora: importe depois.
              </p>
            ) : null}
            {linhasNovas.length > 0 ? (
              <p className="text-muted-foreground">
                {linhasNovas.length === 1 ? "Linha editorial nova" : "Linhas editoriais novas"}, que{" "}
                {linhasNovas.length === 1 ? "entra" : "entram"} no Playbook:{" "}
                {linhasNovas.join(", ")}.
              </p>
            ) : null}
            {ideias.length > 0 ? (
              <ul className="grid max-h-56 gap-2 overflow-y-auto">
                {ideias.map((i) => {
                  const formato = opcaoDe(OPCOES_DE_FORMATO, i.formato);
                  const origem = opcaoDe(OPCOES_DE_ORIGEM, i.origem);
                  const prioridade = opcaoDe(OPCOES_DE_PRIORIDADE, i.prioridade);
                  return (
                    <li key={i.titulo} className="grid gap-1 rounded-lg border bg-card p-2">
                      <span className="[overflow-wrap:anywhere]">{i.titulo}</span>
                      <span className="flex flex-wrap gap-1">
                        {i.linha_editorial ? (
                          <Etiqueta cor={corDaLinha(i.linha_editorial)}>
                            {i.linha_editorial}
                          </Etiqueta>
                        ) : null}
                        {[formato, origem, prioridade].map((o) =>
                          o ? (
                            <Etiqueta key={o.id} cor={o.cor}>
                              {o.rotulo}
                            </Etiqueta>
                          ) : null,
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <button type="button" onClick={aoFechar} className={BOTAO}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={ideias.length === 0 || ocupado}
            onClick={() => void guardar()}
            className={BOTAO_PRINCIPAL}
          >
            {ocupado
              ? "Guardando…"
              : ideias.length > 0
                ? `Guardar ${quantas(ideias.length)}`
                : "Guardar"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
