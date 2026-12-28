"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { useConsultaEmRascunho } from "@/hooks/motor/useConsultaEmRascunho";
import { useVisoesSalvas } from "@/hooks/motor/useVisoesSalvas";
import { useVisualizacao } from "@/hooks/motor/useVisualizacao";
import { ROLE_RANK } from "@/lib/auth/types";
import type { PreferenciasDaTabela } from "@/lib/motor/layout";
import { abasNaOrdem, reordenarAbas } from "@/lib/motor/ordem-das-abas";

/** Uma aba que já vem pronta: o nome, para que serve e como ela mostra a tabela. */
export interface VisaoDeFabrica {
  id: string;
  nome: string;
  descricao: string;
  config: PreferenciasDaTabela;
}

/**
 * As ABAS de uma tela em formato de tabela: as de fábrica (cada pessoa ajusta a sua) e as salvas (da
 * organização), a ativa pelo endereço (`?v=`) e os filtros dela em rascunho até "Salvar".
 *
 * `fabrica` tem de ser uma constante da tela: a primeira aba é a principal e não se apaga; as outras,
 * apagadas, voltam pelo "+". Usada com `TabelaComVisoes`, que desenha tudo isto.
 */
export function useVisoesDaTela(tela: string, fabrica: readonly VisaoDeFabrica[]) {
  const router = useRouter();
  const caminho = usePathname();
  const parametros = useSearchParams();
  const org = useActiveOrg();
  const podeEditar = ROLE_RANK[org?.role ?? "viewer"] >= ROLE_RANK.agent;

  const prontas = fabrica.map((f, i) => {
    // A lista é constante, então a quantidade e a ordem dos hooks nunca mudam.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const minha = useVisualizacao(i === 0 ? tela : `${tela}-${f.id}`);
    const mexida = Object.keys(minha.preferencias).length > 0;
    const preferencias = mexida ? minha.preferencias : f.config;
    return {
      ...f,
      nome: preferencias.nome ?? f.nome,
      preferencias,
      posicao: preferencias.posicao ?? -1_000_000 + i * 1000,
      oculta: i > 0 && preferencias.oculta === true,
      atualizar: (mudar: (atual: PreferenciasDaTabela) => PreferenciasDaTabela) =>
        minha.atualizar((p) => mudar(Object.keys(p).length > 0 ? p : f.config)),
    };
  });
  const { visoes, salvarConfig, criarVisao, editarVisao, apagarVisao, arquivarVisao } =
    useVisoesSalvas(tela, podeEditar);

  const ordem = abasNaOrdem([
    ...prontas.filter((p) => !p.oculta).map((p) => ({ id: p.id, posicao: p.posicao })),
    ...visoes.map((v) => ({ id: v.id, posicao: v.position })),
  ]);
  const pedida = parametros.get("v");
  const ativaId = ordem.find((a) => a.id === pedida)?.id ?? ordem[0]!.id;
  const pronta = prontas.find((p) => p.id === ativaId);
  const salva = visoes.find((v) => v.id === ativaId);

  const atualizar = (mudar: (atual: PreferenciasDaTabela) => PreferenciasDaTabela) => {
    if (salva) salvarConfig(salva.id, mudar(salva.config));
    else pronta?.atualizar(mudar);
  };
  const editavel = podeEditar && (salva?.editavel ?? true);
  const rascunho = useConsultaEmRascunho({
    ativaId,
    salvas: salva?.config ?? pronta?.preferencias ?? {},
    atualizar,
    podeSalvar: editavel,
  });

  const irPara = (id: string) => {
    const p = new URLSearchParams(parametros.toString());
    p.set("v", id);
    router.replace(`${caminho}?${p.toString()}`, { scroll: false });
  };
  const mudarPosicao = (id: string, posicao: number) => {
    const alvo = prontas.find((p) => p.id === id);
    if (alvo) alvo.atualizar((p) => ({ ...p, posicao }));
    else void editarVisao(id, { position: posicao });
  };
  const indice = ordem.findIndex((a) => a.id === ativaId);

  return {
    podeEditar,
    editavel,
    ativaId,
    nome: salva?.name ?? pronta?.nome ?? "",
    ehDeFabrica: !salva,
    ...rascunho,
    atualizar,
    abas: ordem.map((a) => ({
      id: a.id,
      nome: prontas.find((p) => p.id === a.id)?.nome ?? visoes.find((v) => v.id === a.id)!.name,
      tipo: "tabela" as const,
    })),
    irPara,
    reordenar: (id: string, antesDeId: string | null) => {
      for (const x of reordenarAbas(ordem, id, antesDeId)) mudarPosicao(x.id, x.posicao);
    },
    mover: (direcao: -1 | 1) => {
      // Para a esquerda: antes da vizinha. Para a direita: antes da seguinte à vizinha.
      const antes = direcao === -1 ? ordem[indice - 1] : ordem[indice + 2];
      if (direcao === -1 && !antes) return;
      for (const x of reordenarAbas(ordem, ativaId, antes?.id ?? null))
        mudarPosicao(x.id, x.posicao);
    },
    podeMover: { esquerda: indice > 0, direita: indice < ordem.length - 1 },
    criar: async (nome: string) => {
      const v = await criarVisao({
        name: nome,
        type: "tabela",
        config: { ...rascunho.preferencias, nome: undefined, posicao: undefined },
      });
      if (v) irPara(v.id);
    },
    renomear: (nome: string) => {
      if (salva) void editarVisao(salva.id, { name: nome });
      else pronta?.atualizar((p) => ({ ...p, nome }));
    },
    /** As de fábrica apagadas, para trazer de volta pelo "+". */
    apagadas: prontas
      .filter((p) => p.oculta)
      .map(({ id, nome, descricao }) => ({ id, nome, descricao })),
    trazerDeVolta: (id: string) => {
      prontas.find((p) => p.id === id)?.atualizar((p) => ({ ...p, oculta: undefined }));
      irPara(id);
    },
    /** Ausente na aba principal, que não se apaga. */
    apagar:
      ativaId === fabrica[0]!.id
        ? undefined
        : () => {
            if (salva) void apagarVisao(salva.id);
            else pronta?.atualizar((p) => ({ ...p, oculta: true }));
            irPara(fabrica[0]!.id);
          },
    arquivar:
      salva && salva.editavel === false
        ? () => {
            void arquivarVisao(salva.id);
            irPara(fabrica[0]!.id);
          }
        : undefined,
  };
}

export type VisoesDaTela = ReturnType<typeof useVisoesDaTela>;
