"use client";

import { useEffect, useState } from "react";

import { useAuth } from "@/hooks/auth/AuthProvider";
import { useVisoesSalvas } from "@/hooks/motor/useVisoesSalvas";
import {
  NADA_GUARDADO,
  PADRAO_COMPLETO,
  PADRAO_SIMPLES,
  ajustarEscolha,
  configDaEscolha,
  escolhaDaConfig,
  escolhaDeFabrica,
  lerGuardado,
  mesmaEscolha,
  type EscolhaDeColunas,
  type PadroesGuardados,
} from "@/lib/marketing/padroes-de-colunas";

export interface PadraoDeColunas {
  id: string;
  nome: string;
  /** Simples e Completo: não se renomeiam nem se apagam. */
  deFabrica: boolean;
  /** Fui eu que criei (ou é antigo e sou gerente): posso mudar, renomear e apagar. */
  editavel: boolean;
}

/**
 * Os padrões de colunas do Dia a dia: os dois de fábrica mais os criados na empresa para este
 * canal. O padrão aberto e as mudanças não salvas ficam neste navegador, por empresa.
 */
export function usePadroesDeColunas(
  canal: string,
  disponiveis: readonly { id: string; padrao: boolean }[],
  podeEditar: boolean,
) {
  const { activeOrg } = useAuth();
  const salvas = useVisoesSalvas(`dia-a-dia-${canal}`, podeEditar);
  const chave = `m1.diaadia.colunas.v2.${activeOrg?.orgId ?? "sem-empresa"}.${canal}`;
  const ids = disponiveis.map((c) => c.id);
  const simples = escolhaDeFabrica(PADRAO_SIMPLES, disponiveis);

  const [guardado, setGuardado] = useState<PadroesGuardados>(NADA_GUARDADO);
  useEffect(() => {
    try {
      setGuardado(
        lerGuardado(
          window.localStorage.getItem(chave),
          window.localStorage.getItem(`m1.diaadia.colunas.v1.${canal}`),
          simples,
        ),
      );
    } catch {
      /* sem armazenamento: segue com o Simples */
    }
    // `simples` é recriado a cada render; quem decide reler é a empresa e o canal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, canal]);
  function guardar(novo: PadroesGuardados) {
    setGuardado(novo);
    try {
      window.localStorage.setItem(chave, JSON.stringify(novo));
    } catch {
      /* o navegador pode bloquear: vale só nesta sessão */
    }
  }

  const lista: PadraoDeColunas[] = [
    { id: PADRAO_SIMPLES, nome: "Simples", deFabrica: true, editavel: false },
    { id: PADRAO_COMPLETO, nome: "Completo", deFabrica: true, editavel: false },
    ...salvas.visoes.map((v) => ({
      id: v.id,
      nome: v.name,
      deFabrica: false,
      editavel: podeEditar && v.editavel !== false,
    })),
  ];
  // O padrão lembrado pode ter sido apagado por outra pessoa: volta ao Simples.
  const ativo = lista.some((p) => p.id === guardado.ativo) ? guardado.ativo : PADRAO_SIMPLES;
  const visao = salvas.visoes.find((v) => v.id === ativo);
  const original = visao
    ? ajustarEscolha(escolhaDaConfig(visao.config), ids)
    : ativo === PADRAO_COMPLETO
      ? escolhaDeFabrica(PADRAO_COMPLETO, disponiveis)
      : simples;
  const rascunho = guardado.rascunhos[ativo];
  const escolha = rascunho ? ajustarEscolha(rascunho, ids) : original;

  const semRascunho = (id: string) =>
    Object.fromEntries(Object.entries(guardado.rascunhos).filter(([k]) => k !== id));
  const desfazer = () => guardar({ ativo, rascunhos: semRascunho(ativo) });

  return {
    lista,
    ativo,
    escolha,
    modificado: !mesmaEscolha(escolha, original),
    escolher: (id: string) => guardar({ ...guardado, ativo: id }),
    mudar: (nova: EscolhaDeColunas) =>
      mesmaEscolha(nova, original)
        ? desfazer()
        : guardar({ ativo, rascunhos: { ...guardado.rascunhos, [ativo]: nova } }),
    desfazer,
    /** Grava as mudanças no padrão aberto (só nos criados por quem está usando). */
    salvarMudancas: () => {
      salvas.salvarConfig(ativo, configDaEscolha(escolha));
      desfazer();
    },
    /** Cria um padrão com as colunas que estão na tela e já o abre. Falso = não salvou. */
    criar: async (nome: string): Promise<boolean> => {
      const nova = await salvas.criarVisao({
        name: nome,
        type: "tabela",
        config: configDaEscolha(escolha),
      });
      if (!nova) return false;
      guardar({ ativo: nova.id, rascunhos: semRascunho(ativo) });
      return true;
    },
    renomear: async (id: string, nome: string): Promise<boolean> =>
      (await salvas.editarVisao(id, { name: nome })) !== undefined,
    apagar: (id: string) => salvas.apagarVisao(id),
    /** O padrão é de outra pessoa: some só da minha lista. */
    tirarDaMinhaLista: (id: string) => salvas.arquivarVisao(id),
  };
}

export type PadroesDeColunasDaTela = ReturnType<typeof usePadroesDeColunas>;
