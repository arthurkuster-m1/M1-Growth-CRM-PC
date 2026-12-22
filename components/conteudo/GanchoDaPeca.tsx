"use client";

import { useState } from "react";

import { corDaLinha } from "@/components/conteudo/LinhaEditorial";
import { BOTAO, CAMPO, CARTAO } from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { usePlaybook } from "@/hooks/conteudo/usePlaybook";
import { opcaoDe } from "@/lib/conteudo/pecas";
import { OPCOES_DE_SITUACAO, OPCOES_DE_TIPO, type Gancho } from "@/lib/conteudo/playbook";
import { cn } from "@/lib/utils";

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** O que já venceu primeiro; aposentado por último. */
const ORDEM: Record<Gancho["situacao"], number> = { venceu: 0, para_testar: 1, aposentado: 2 };

/** O GANCHO DA PEÇA: escolhe um do banco e, se a pessoa quiser, põe a frase no começo do texto. */
export function GanchoDaPeca({
  ganchoId,
  linha,
  aberta,
  aoEscolher,
  aoInserir,
}: {
  ganchoId: string | null;
  linha: string | null;
  aberta: boolean;
  aoEscolher: (id: string | null) => void;
  aoInserir: (texto: string) => void;
}) {
  const { dados } = usePlaybook();
  const [escolhendo, setEscolhendo] = useState(false);
  const atual = dados?.ganchos.find((g) => g.id === ganchoId);
  // Sem o Playbook (carregando, ou o banco sem a atualização) a peça segue normal, só sem este quadro.
  if (!dados) return null;
  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
      <h2 className="text-base font-semibold">Gancho</h2>
      {atual ? (
        <div className="grid gap-2 rounded-xl border p-3">
          <p className="text-base [overflow-wrap:anywhere]">{atual.texto}</p>
          <Selos gancho={atual} dados={dados.linhas} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Escolha um gancho do Playbook. Assim o app mede quais funcionam melhor.
        </p>
      )}
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <button type="button" onClick={() => setEscolhendo(true)} className={BOTAO}>
          {atual ? "Trocar o gancho" : "Escolher do banco de ganchos"}
        </button>
        {atual && aberta ? (
          <button type="button" onClick={() => aoInserir(atual.texto)} className={BOTAO}>
            Pôr no começo do texto
          </button>
        ) : null}
        {atual ? (
          <button type="button" onClick={() => aoEscolher(null)} className={BOTAO}>
            Tirar
          </button>
        ) : null}
      </div>
      {escolhendo ? (
        <Escolher
          ganchos={dados.ganchos}
          linhas={dados.linhas}
          linhaDaPeca={dados.linhas.find((l) => l.nome === linha)?.id ?? null}
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={(id) => {
            aoEscolher(id);
            setEscolhendo(false);
          }}
        />
      ) : null}
    </section>
  );
}

type Linhas = readonly { id: string; nome: string }[];

function Selos({ gancho, dados }: { gancho: Gancho; dados: Linhas }) {
  const situacao = opcaoDe(OPCOES_DE_SITUACAO, gancho.situacao)!;
  const tipo = opcaoDe(OPCOES_DE_TIPO, gancho.tipo);
  const linha = dados.find((l) => l.id === gancho.linha_id);
  return (
    <span className="flex flex-wrap gap-1.5">
      <Etiqueta cor={situacao.cor}>{situacao.rotulo}</Etiqueta>
      {tipo ? <Etiqueta cor={tipo.cor}>{tipo.rotulo}</Etiqueta> : null}
      {linha ? <Etiqueta cor={corDaLinha(linha.nome)}>{linha.nome}</Etiqueta> : null}
    </span>
  );
}

function Escolher({
  ganchos,
  linhas,
  linhaDaPeca,
  aoEscolher,
  aoFechar,
}: {
  ganchos: readonly Gancho[];
  linhas: Linhas;
  linhaDaPeca: string | null;
  aoEscolher: (id: string) => void;
  aoFechar: () => void;
}) {
  const [busca, setBusca] = useState("");
  // Abre na linha da peça só quando ela tem gancho: uma lista vazia pareceria um banco vazio.
  const [linha, setLinha] = useState(() =>
    ganchos.some((g) => g.linha_id !== null && g.linha_id === linhaDaPeca) ? linhaDaPeca! : "",
  );
  const [tipo, setTipo] = useState("");
  const lista = ganchos
    .filter(
      (g) =>
        (!linha || g.linha_id === linha) &&
        (!tipo || g.tipo === tipo) &&
        semAcento(g.texto).includes(semAcento(busca.trim())),
    )
    .sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.position - b.position);
  return (
    <Dialog open onOpenChange={(a) => (a ? null : aoFechar())}>
      <DialogContent className="p-4 sm:max-w-xl sm:p-6">
        <DialogTitle>Banco de ganchos</DialogTitle>
        <DialogDescription className="sr-only">Escolha um gancho para esta peça.</DialogDescription>
        <input
          type="search"
          value={busca}
          aria-label="Buscar gancho"
          placeholder="Buscar"
          onChange={(e) => setBusca(e.target.value)}
          className={CAMPO}
        />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <SelectDoApp
            aria-label="Linha editorial"
            value={linha}
            onChange={(e) => setLinha(e.target.value)}
            className="min-h-11 w-full"
          >
            <option value="">Todas as linhas</option>
            {linhas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nome}
              </option>
            ))}
          </SelectDoApp>
          <SelectDoApp
            aria-label="Tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="min-h-11 w-full"
          >
            <option value="">Todos os tipos</option>
            {OPCOES_DE_TIPO.map((o) => (
              <option key={o.id} value={o.id}>
                {o.rotulo}
              </option>
            ))}
          </SelectDoApp>
        </div>
        {lista.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {ganchos.length === 0
              ? "O banco ainda está vazio. Cadastre os ganchos no Playbook."
              : "Nenhum gancho combina com a busca."}
          </p>
        ) : (
          <ul className="grid max-h-[45dvh] gap-2 overflow-y-auto">
            {lista.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => aoEscolher(g.id)}
                  className="grid w-full gap-2 rounded-xl border p-3 text-left hover:bg-secondary/50"
                >
                  <span className="text-base [overflow-wrap:anywhere]">{g.texto}</span>
                  <Selos gancho={g} dados={linhas} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
