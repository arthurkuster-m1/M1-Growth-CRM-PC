"use client";
import { startTransition, useState } from "react";

import { toggleSidebar } from "@/app/actions/shell/toggleSidebar";

/**
 * O menu lateral do computador, aberto ou recolhido por completo. Quem guarda é a casca, porque dois
 * vizinhos precisam saber: o próprio menu (que some) e a barra de cima (que mostra o botão de abrir).
 * A tela responde na hora; o cookie vai em seguida, para o próximo carregamento já nascer certo.
 */
export function useMenuRecolhido(inicial: boolean) {
  const [recolhido, setRecolhido] = useState(inicial);
  const alternar = () => {
    setRecolhido(!recolhido);
    startTransition(async () => {
      try {
        await toggleSidebar(recolhido);
      } catch {
        // Sem conexão: a escolha vale nesta tela, só não é lembrada.
      }
    });
  };
  return { recolhido, alternar };
}
