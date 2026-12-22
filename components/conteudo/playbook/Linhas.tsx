"use client";

import { porcento } from "@/components/conteudo/Pecas";
import { Cadastro, type CampoDoCadastro } from "@/components/conteudo/playbook/Cadastro";
import { usePecas, useResultadosDoConteudo } from "@/hooks/conteudo/usePecas";
import { useAcoesDoPlaybook, type DadosDoPlaybook } from "@/hooks/conteudo/usePlaybook";
import { OPCOES_DE_FORMATO } from "@/lib/conteudo/pecas";
import { OPCOES_DE_OBJETIVO, type LinhaEditorial } from "@/lib/conteudo/playbook";
import { agruparPorPeca, somar } from "@/lib/conteudo/resultados";

const CAMPOS: CampoDoCadastro[] = [
  {
    id: "nome",
    titulo: "Linha editorial",
    tipo: "texto",
    largura: 280,
    maximo: 120,
    ajuda: "Mudar o nome aqui muda também nas peças que usam esta linha.",
  },
  {
    id: "atributo",
    titulo: "O que ela prova da marca",
    tipo: "longo",
    largura: 260,
    maximo: 500,
  },
  { id: "objetivo", titulo: "Objetivo", tipo: "opcao", largura: 130, opcoes: OPCOES_DE_OBJETIVO },
  {
    id: "formatos",
    titulo: "Formatos",
    tipo: "opcoes",
    largura: 230,
    opcoes: OPCOES_DE_FORMATO,
  },
  {
    id: "observacao",
    titulo: "Observação",
    tipo: "longo",
    largura: 220,
    maximo: 2000,
    padrao: false,
  },
];

/** AS LINHAS EDITORIAIS: os temas fixos da marca, e quanto cada um já produziu e rendeu. */
export function Linhas({ dados }: { dados: DadosDoPlaybook }) {
  const { criar, editar, apagar } = useAcoesDoPlaybook();
  const { pecas } = usePecas();
  const { resultados } = useResultadosDoConteudo();
  const porPeca = agruparPorPeca(resultados, "7d");
  const pecasDe = (l: LinhaEditorial) => pecas.filter((p) => p.linha_editorial === l.nome);
  const engajamento = (l: LinhaEditorial) =>
    somar(pecasDe(l).flatMap((p) => porPeca.get(p.id) ?? [])).engajamento;

  return (
    <Cadastro<LinhaEditorial>
      tela="conteudo-linhas"
      um="linha editorial"
      novo="Nova linha editorial"
      itens={dados.linhas}
      campos={CAMPOS}
      podeEditar={dados.pode_editar}
      vazio="Nenhuma linha editorial ainda. Escreva a primeira no campo abaixo e aperte Enter."
      extras={[
        {
          id: "pecas",
          titulo: "Peças",
          largura: 90,
          celula: (l) => <span className="px-2 text-sm tabular-nums">{pecasDe(l).length}</span>,
        },
        {
          id: "engajamento",
          titulo: "Engajamento 7 dias",
          largura: 170,
          celula: (l) => (
            <span className="px-2 text-sm tabular-nums">{porcento(engajamento(l))}</span>
          ),
        },
      ]}
      aoCriar={async (v) => (await criar("linhas", v)) !== null}
      aoEditar={(id, patch) => editar("linhas", id, patch)}
      aoApagar={(id) => apagar("linhas", id)}
    />
  );
}
