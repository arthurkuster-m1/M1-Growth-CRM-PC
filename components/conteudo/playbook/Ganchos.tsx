"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { corDaLinha } from "@/components/conteudo/LinhaEditorial";
import { BOTAO, porcento } from "@/components/conteudo/Pecas";
import { Cadastro, type CampoDoCadastro } from "@/components/conteudo/playbook/Cadastro";
import { useAcoesDasPecas, useResultadosDoConteudo } from "@/hooks/conteudo/usePecas";
import { useAcoesDoPlaybook, type DadosDoPlaybook } from "@/hooks/conteudo/usePlaybook";
import { OPCOES_DE_SITUACAO, OPCOES_DE_TIPO, type Gancho } from "@/lib/conteudo/playbook";
import { agruparPorPeca, somar } from "@/lib/conteudo/resultados";
import { randomId } from "@/lib/random-id";
import { ArrowRight, Copy } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** O BANCO DE GANCHOS: cadastrar, filtrar, ver o que já rendeu e reutilizar numa peça nova. */
export function Ganchos({ dados }: { dados: DadosDoPlaybook }) {
  const { criar, editar, apagar } = useAcoesDoPlaybook();
  const { criar: criarPeca } = useAcoesDasPecas();
  const { resultados } = useResultadosDoConteudo();
  const router = useRouter();
  const [usando, setUsando] = useState<string | null>(null);

  const campos: CampoDoCadastro[] = [
    {
      id: "texto",
      titulo: "Gancho",
      tipo: "texto",
      largura: 380,
      ajuda: "A frase dos 3 primeiros segundos. Use [colchetes] no que muda a cada peça.",
    },
    { id: "tipo", titulo: "Tipo", tipo: "opcao", largura: 150, opcoes: OPCOES_DE_TIPO },
    {
      id: "linha_id",
      titulo: "Linha editorial",
      tipo: "opcao",
      largura: 190,
      opcoes: dados.linhas.map((l) => ({ id: l.id, rotulo: l.nome, cor: corDaLinha(l.nome) })),
    },
    {
      id: "situacao",
      titulo: "Situação",
      tipo: "opcao",
      largura: 140,
      opcoes: OPCOES_DE_SITUACAO,
      semVazio: true,
    },
    {
      id: "resultado",
      titulo: "O que provou",
      tipo: "longo",
      largura: 210,
      maximo: 500,
      ajuda: "Exemplo: 120 mil de alcance e 900 salvamentos no Reels de março.",
    },
    { id: "link", titulo: "Link da prova", tipo: "link", largura: 130 },
    {
      id: "observacao",
      titulo: "Observação",
      tipo: "longo",
      largura: 220,
      maximo: 2000,
      padrao: false,
    },
  ];

  const pecasDe = new Map<string, string[]>();
  for (const u of dados.usos) {
    pecasDe.set(u.gancho_id, [...(pecasDe.get(u.gancho_id) ?? []), u.peca_id]);
  }
  const porPeca = agruparPorPeca(resultados, "7d");
  const engajamento = (g: Gancho) =>
    somar((pecasDe.get(g.id) ?? []).flatMap((p) => porPeca.get(p) ?? [])).engajamento;
  const vezes = (g: Gancho) => pecasDe.get(g.id)?.length ?? 0;

  async function usar(g: Gancho) {
    setUsando(g.id);
    const nova = await criarPeca({
      titulo: g.texto,
      status: "rascunho",
      gancho_id: g.id,
      linha_editorial: dados.linhas.find((l) => l.id === g.linha_id)?.nome ?? null,
      origem: g.situacao === "venceu" ? "gancho_vencedor" : "agencia",
      blocos: [{ id: randomId(), tipo: "texto", texto: g.texto }],
    });
    setUsando(null);
    if (nova) router.push(`/app/conteudo/conteudos/${nova.id}?de=playbook`);
  }
  const copiar = async (g: Gancho) => {
    try {
      await navigator.clipboard.writeText(g.texto);
      toast.success("Gancho copiado.");
    } catch {
      toast.error("O navegador não deixou copiar.");
    }
  };

  return (
    <Cadastro<Gancho>
      tela="conteudo-ganchos"
      um="gancho"
      novo="Novo gancho"
      itens={dados.ganchos}
      campos={campos}
      podeEditar={dados.pode_editar}
      inicial={{ situacao: "para_testar" }}
      vazio="Nenhum gancho ainda. Escreva o primeiro no campo abaixo e aperte Enter."
      acoes={[
        {
          id: "usar",
          titulo: "Reutilizar",
          largura: 150,
          celula: (g) => (
            <button
              type="button"
              disabled={usando !== null}
              onClick={() => void usar(g)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary disabled:opacity-50 max-md:h-11 max-md:text-sm"
            >
              Criar peça
              <ArrowRight size={12} weight="bold" aria-hidden />
            </button>
          ),
        },
      ]}
      extras={[
        {
          id: "usos",
          titulo: "Peças",
          largura: 90,
          celula: (g) => <span className="px-2 text-sm tabular-nums">{vezes(g)}</span>,
        },
        {
          id: "engajamento",
          titulo: "Engajamento 7 dias",
          largura: 170,
          celula: (g) => (
            <span className="px-2 text-sm tabular-nums">{porcento(engajamento(g))}</span>
          ),
        },
      ]}
      filtrosExtras={[
        { id: "usos", titulo: "Peças", tipo: "numero", valorDe: vezes },
        {
          id: "engajamento",
          titulo: "Engajamento 7 dias",
          tipo: "numero",
          valorDe: (g) => {
            const e = engajamento(g);
            return e === null ? null : Math.round(e * 1000) / 10;
          },
        },
      ]}
      aoCriar={async (v) => (await criar("ganchos", v)) !== null}
      aoEditar={(id, patch) => editar("ganchos", id, patch)}
      aoApagar={(id) => apagar("ganchos", id)}
      naFicha={(g) => (
        <div className="grid grid-cols-1 gap-2 rounded-xl bg-secondary/50 p-3 sm:grid-cols-2">
          <button type="button" onClick={() => void copiar(g)} className={cn(BOTAO, "w-full")}>
            <Copy size={16} aria-hidden />
            Copiar o gancho
          </button>
          <button
            type="button"
            disabled={usando !== null}
            onClick={() => void usar(g)}
            className={cn(BOTAO, "w-full")}
          >
            Criar peça com ele
            <ArrowRight size={16} aria-hidden />
          </button>
        </div>
      )}
    />
  );
}
