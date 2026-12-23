"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useAnotacoesLocais } from "@/hooks/anotacoes/useAnotacoesLocais";
import type { Documento } from "@/lib/anotacoes/documento";
import type { NotaAberta } from "@/lib/anotacoes/paginas";

const ESPERA_PARA_GRAVAR_MS = 300;

export type EstadoDoSalvamento = "salvo" | "pendente" | "salvando" | "erro";

/**
 * Uma página de anotação aberta: abre do aparelho NA HORA (a rede só entra se a página nunca foi
 * baixada) e salva no aparelho a cada pausa da digitação; o envio é do sincronizador. `versao` sobe
 * quando o texto foi trocado por outro lugar (e você não estava digitando): quem mostra o editor a
 * usa na `key` para ele reabrir com o texto novo.
 */
export function useNota(id: string) {
  const base = useAnotacoesLocais();
  const [pagina, setPagina] = useState<NotaAberta | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [estado, setEstado] = useState<EstadoDoSalvamento>("salvo");
  const [edicao, setEdicao] = useState<Documento | null>(null);
  const [versao, setVersao] = useState(0);
  const pendente = useRef<Documento | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    let vivo = true;
    setPagina(null);
    setEdicao(null);
    setFalhou(false);
    setCarregando(true);
    setEstado("salvo");
    pendente.current = null;
    if (!base) return;
    const { armazem, sync } = base;

    void (async () => {
      try {
        let resumo = armazem.obter(id);
        if (!resumo) {
          await sync.sincronizar();
          resumo = armazem.obter(id);
        }
        if (!resumo) {
          if (vivo) setFalhou(true);
          return;
        }
        let b = await armazem.lerBlocos(id);
        if (!b && !resumo.novo) {
          await sync.baixarBlocos(id).catch(() => false);
          b = await armazem.lerBlocos(id);
        } else {
          void sync.sincronizar(); // mostra o que já tem e confere se mudou
        }
        if (!vivo) return;
        if (b) setPagina({ ...resumo, blocks: b.blocks });
        else setFalhou(true);
      } catch {
        if (vivo) setFalhou(true);
      } finally {
        if (vivo) setCarregando(false);
      }
    })();

    // o texto foi trocado por outro lugar: se você não está digitando, mostra o novo
    const solta = armazem.assinar((e) => {
      if (e.tipo !== "blocos" || e.id !== id || e.origem !== "servidor" || pendente.current) return;
      void armazem.lerBlocos(id).then((novo) => {
        const resumo = armazem.obter(id);
        if (!vivo || !novo || !resumo) return;
        setPagina((atual) => {
          if (atual) setVersao((v) => v + 1);
          return { ...resumo, blocks: novo.blocks };
        });
        setEdicao(null);
        setFalhou(false);
      });
    });
    return () => {
      vivo = false;
      solta();
    };
  }, [id, base]);

  /** Grava no aparelho o que está pendente (não espera a rede). */
  const gravar = useCallback(async (): Promise<boolean> => {
    const alvo = pendente.current;
    if (!alvo || !base) return true;
    pendente.current = null;
    try {
      await base.armazem.salvarBlocos(id, alvo);
      setEstado(pendente.current ? "pendente" : "salvo");
      return true;
    } catch {
      pendente.current = pendente.current ?? alvo;
      setEstado("erro");
      return false;
    }
  }, [id, base]);

  const editar = useCallback(
    (blocos: Documento) => {
      setEdicao(blocos);
      pendente.current = blocos;
      setEstado("pendente");
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => {
        temporizador.current = undefined;
        void gravar();
      }, ESPERA_PARA_GRAVAR_MS);
    },
    [gravar],
  );

  // Saiu da página, escondeu ou fechou a aba com edição pendente: grava agora.
  useEffect(() => {
    const sair = () => {
      if (!temporizador.current) return;
      clearTimeout(temporizador.current);
      temporizador.current = undefined;
      void gravar();
    };
    const oculta = () => {
      if (document.visibilityState === "hidden") sair();
    };
    document.addEventListener("visibilitychange", oculta);
    window.addEventListener("pagehide", sair);
    return () => {
      document.removeEventListener("visibilitychange", oculta);
      window.removeEventListener("pagehide", sair);
      sair();
    };
  }, [gravar]);

  const blocos: Documento = edicao ?? pagina?.blocks ?? [];

  return { pagina, blocos, estado, editar, carregando, falhou, versao };
}
