/**
 * O PREPARO: o que vem antes de validar e de vender, em qualquer empresa. Primeiro o onboarding (sem acesso
 * e sem cadastro nada anda), depois os gargalos e os estudos, depois a oferta. Cada etapa junta ações da
 * trilha (`F1.…`) e tarefas do Caminho (`F2.CA.…`), na ordem em que se faz.
 */
export interface EtapaDoPreparo {
  id: "onboarding" | "estudos" | "criar-oferta";
  titulo: string;
  porque: string;
  tarefas: readonly string[];
}

export const PREPARO: readonly EtapaDoPreparo[] = [
  {
    id: "onboarding",
    titulo: "Fazer o onboarding",
    porque: "Sem as informações, os acessos e a conta de anúncios, nada anda.",
    tarefas: [
      "F1.ON.01", // conferir o raio-x
      "F2.CA.47", // o que ficou em "Não sei"
      "F2.CA.46", // meta e ticket
      "F2.CA.13", // Business Manager e conta de anúncios (no lugar de F1.ON.06)
      "F1.ON.06",
      "F2.CA.29", // logo, fotos e vídeos
      "F1.MK.04", // plataformas
      "F2.CA.28", // contatos no CRM (no lugar de F1.VE.04)
      "F1.VE.04",
    ],
  },
  {
    id: "estudos",
    titulo: "Analisar os gargalos e fazer os estudos",
    porque: "Primeiro entender o problema, o cliente e o mercado. A oferta sai daqui.",
    tarefas: [
      "F1.ON.03",
      "F1.ON.04",
      "F1.ON.07",
      "F1.ON.02",
      "F1.PO.01",
      "F1.PO.02",
      "F1.PO.03",
      "F1.PO.04",
      "F1.ON.05",
      "F1.ON.08",
    ],
  },
  {
    id: "criar-oferta",
    titulo: "Definir e criar a oferta",
    porque:
      "Para quem é, o que entrega, por quanto e quais produtos. Sem isso não há o que testar.",
    tarefas: ["F2.CA.01", "F1.PO.06", "F1.PO.07", "F2.CA.27", "F1.PO.05"],
  },
];

const LUGAR = new Map(
  PREPARO.flatMap((e) => e.tarefas.map((id) => [id, e.id] as const)).map(([id, etapa], i) => [
    id,
    { etapa, i },
  ]),
);
export const etapaDoPreparo = (tarefaId: string): EtapaDoPreparo["id"] | null =>
  LUGAR.get(tarefaId)?.etapa ?? null;
export const lugarNoPreparo = (tarefaId: string): number => LUGAR.get(tarefaId)?.i ?? Infinity;
export const ehDoPreparo = (etapaId: string): boolean => PREPARO.some((e) => e.id === etapaId);
