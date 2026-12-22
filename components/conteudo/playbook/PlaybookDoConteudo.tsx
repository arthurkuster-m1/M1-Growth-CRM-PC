"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  CartaoVazio,
} from "@/components/conteudo/Pecas";
import { Ganchos } from "@/components/conteudo/playbook/Ganchos";
import {
  ImportarParaOPlaybook,
  resumoDaImportacao,
  useImportarParaOPlaybook,
} from "@/components/conteudo/playbook/ImportarParaOPlaybook";
import { Linhas } from "@/components/conteudo/playbook/Linhas";
import { Modelos } from "@/components/conteudo/playbook/Modelos";
import { Formatos, Metas } from "@/components/conteudo/playbook/Regras";
import { Switch } from "@/components/ui/switch";
import {
  useAcoesDoPlaybook,
  usePlaybook,
  type DadosDoPlaybook,
} from "@/hooks/conteudo/usePlaybook";
import { ClipboardText } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "ganchos", rotulo: "Ganchos", Tela: Ganchos },
  { id: "modelos", rotulo: "Modelos de roteiro", Tela: Modelos },
  { id: "linhas", rotulo: "Linhas editoriais", Tela: Linhas },
  { id: "formatos", rotulo: "Formatos", Tela: Formatos },
  { id: "metas", rotulo: "Metas", Tela: Metas },
] as const;

/** O que é ferramenta da agência: o cliente não vê, mesmo com o Playbook ligado para ele. */
const SO_DA_AGENCIA = ["ganchos", "modelos"];

/** O PLAYBOOK: os cadastros do conteúdo. O cliente vê (se a agência ligar) menos os da agência. */
export function PlaybookDoConteudo() {
  const { dados, carregando, erro, tentarDeNovo } = usePlaybook();
  // "?aba=modelos": a página da peça abre direto nos modelos.
  const pedida = useSearchParams().get("aba");
  const [aba, setAba] = useState<string>(pedida ?? "ganchos");
  const [colando, setColando] = useState(false);
  if (carregando) return <CartaoCarregando />;
  if (erro || !dados) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;
  if (!dados.pode_editar && !dados.playbook.visivel) {
    return (
      <CartaoVazio titulo="Em breve">
        A agência está preparando o Playbook. Ele aparece aqui quando estiver pronto.
      </CartaoVazio>
    );
  }
  const abas = ABAS.filter((a) => dados.pode_editar || !SO_DA_AGENCIA.includes(a.id));
  const atual = abas.find((a) => a.id === aba) ?? abas[0]!;

  return (
    <div className="grid grid-cols-1 gap-4">
      {dados.pode_editar ? <PlaybookAntigo dados={dados} /> : null}
      <div className={cn(CARTAO, "grid grid-cols-1 gap-3 p-3 sm:p-3")}>
        <nav aria-label="Partes do Playbook" className="flex flex-wrap gap-1">
          {abas.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-current={a.id === atual.id ? "page" : undefined}
              onClick={() => setAba(a.id)}
              className={cn(
                "inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium",
                a.id === atual.id ? "bg-primary text-primary-foreground" : "hover:bg-secondary",
              )}
            >
              {a.rotulo}
            </button>
          ))}
        </nav>
        {dados.pode_editar ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
            <VisivelAoCliente ligado={dados.playbook.visivel} />
            <button type="button" onClick={() => setColando(true)} className={BOTAO}>
              <ClipboardText size={18} aria-hidden />
              Colar de uma vez
            </button>
          </div>
        ) : null}
      </div>
      <atual.Tela key={atual.id} dados={dados} />
      {colando ? <ImportarParaOPlaybook aoFechar={() => setColando(false)} /> : null}
    </div>
  );
}

function VisivelAoCliente({ ligado }: { ligado: boolean }) {
  const { salvarPlaybook } = useAcoesDoPlaybook();
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <Switch
        checked={ligado}
        onCheckedChange={(visivel) => void salvarPlaybook({ visivel })}
        aria-label="O cliente vê o Playbook"
      />
      <span>
        O cliente vê o Playbook
        <span className="block text-muted-foreground">
          Os ganchos e os modelos de roteiro nunca aparecem para ele.
        </span>
      </span>
    </label>
  );
}

/** O Playbook de texto continua guardado: oferece trazer o que ele tem e um caminho para reler. */
function PlaybookAntigo({ dados }: { dados: DadosDoPlaybook }) {
  const { trazer, ocupado } = useImportarParaOPlaybook();
  if (!dados.tem_antigo) return null;
  const { antigo } = dados;
  const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const jaVeio =
    !antigo ||
    antigo.ganchos.some((g) => dados.ganchos.some((x) => igual(x.texto, g.texto))) ||
    antigo.linhas.some((l) => dados.linhas.some((x) => igual(x.nome, l.nome)));
  return (
    <div className={cn(CARTAO, "flex flex-wrap items-center gap-3")}>
      <p className="min-w-0 flex-1 basis-60 text-sm">
        {jaVeio
          ? "As anotações do Playbook antigo continuam guardadas."
          : `O Playbook antigo tem ${resumoDaImportacao(antigo!)}. Quer trazer para as tabelas?`}
      </p>
      <Link href="/app/conteudo/playbook/anotacoes" className={BOTAO}>
        Ver as anotações
      </Link>
      {jaVeio ? null : (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => void trazer(antigo!)}
          className={BOTAO_PRINCIPAL}
        >
          Trazer para as tabelas
        </button>
      )}
    </div>
  );
}
