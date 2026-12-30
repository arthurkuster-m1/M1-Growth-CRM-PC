import {
  CRITERIOS_PADRAO_DA_FILA,
  RESULTADOS_RAPIDOS,
  type CriteriosDaFila,
} from "@/lib/leads/resultados-rapidos";
import type { EtapaDoResultado } from "@/lib/leads/proxima-etapa";

/**
 * A CONFIGURAÇÃO da prospecção (fila "Ligar hoje" e modo prospecção). Fica guardada neste
 * navegador, por pessoa: cada vendedor monta a sessão do seu jeito.
 */
export const TIPOS_DE_PROSPECCAO = ["ligacao", "whatsapp", "instagram", "outro"] as const;
export type TipoDeProspeccao = (typeof TIPOS_DE_PROSPECCAO)[number];

export const PROPRIEDADES_DA_PROSPECCAO = [
  "telefone",
  "ligar",
  "whatsapp",
  "instagram",
  "inbox",
  "ficha",
  "tentativas",
  "melhorHorario",
  "proximaAcao",
  "comentarios",
] as const;
export type PropriedadeDaProspeccao = (typeof PROPRIEDADES_DA_PROSPECCAO)[number];

/**
 * Um botão de resultado do modo prospecção (atalhos 1, 2, 3… pela ordem dos ativos). Cada tipo de
 * prospecção tem a SUA lista: "Caixa postal" não faz sentido no WhatsApp.
 */
export interface ResultadoDaProspeccao {
  id: string;
  /** O texto do botão. */
  rotulo: string;
  ativo: boolean;
  /** O que fica gravado no histórico (vazio = o próprio rótulo). */
  resultado?: string;
  /** O próximo passo marcado automaticamente (texto) e em quantos dias úteis. */
  proximo?: string;
  diasUteis?: number;
  /** Pergunta a data do retorno em vez de usar dias úteis. */
  pedeData?: boolean;
  /** Pede o que foi conversado (obrigatório). */
  exigeComentario?: boolean;
  /** Encerra a oportunidade como perdida (pede o motivo). */
  perde?: boolean;
  /** Abre a Agenda para marcar com o cliente; o resultado só se registra depois de marcado. */
  agenda?: boolean;
  /** O status (etapa do funil) para onde o lead vai. */
  etapa?: EtapaDoResultado;
  /** Deixa o resultado trazer o lead de volta para uma etapa anterior (de fábrica, só avança). */
  podeVoltar?: boolean;
  /** Tag somada ao cliente, com contagem: "Não atendeu", "Não atendeu: 2x"… */
  tag?: string;
  /** Por onde foi, quando não é o meio do tipo de prospecção (ex.: mensagem depois da ligação). */
  meio?: "whatsapp";
}

const EM_CONTATO: EtapaDoResultado = { ids: [], nomes: ["Em contato", "Contatado", "Abordagem"] };
const CONVERSANDO: EtapaDoResultado = { ids: [], nomes: ["Em contato", "Contatado", "Contato"] };
const QUALIFICADO: EtapaDoResultado = {
  ids: [],
  nomes: ["Qualificado", "Lead qualificado", "MQL", "Contato com decisor"],
};

/** O que os resultados de fábrica mudam no lead sozinhos (a pessoa troca na configuração). */
const AUTOMACOES_DE_FABRICA: Record<string, Partial<ResultadoDaProspeccao>> = {
  nao_atendeu: { tag: "Não atendeu", etapa: EM_CONTATO },
  caixa_postal: { tag: "Caixa postal", etapa: EM_CONTATO },
  sem_resposta: { tag: "Sem resposta", etapa: EM_CONTATO },
  dm_enviada: { tag: "Mensagem enviada", etapa: EM_CONTATO },
  mensagem_enviada: { tag: "Mensagem enviada", etapa: EM_CONTATO },
  conversa: { etapa: CONVERSANDO },
  decisor: { etapa: QUALIFICADO },
  qualificado: { etapa: QUALIFICADO },
};
const comAutomacao = (r: ResultadoDaProspeccao): ResultadoDaProspeccao => ({
  ...AUTOMACOES_DE_FABRICA[r.id],
  ...r,
});

/** "Mensagem enviada" e "Lead qualificado", para o tipo que ainda não os tem. */
function comMensagemEQualificado(
  lista: readonly ResultadoDaProspeccao[],
  tipo: TipoDeProspeccao,
): ResultadoDaProspeccao[] {
  const nova = [...lista];
  const porLigacao = tipo === "ligacao" || tipo === "outro";
  if (!nova.some((r) => r.id === "mensagem_enviada" || r.id === "dm_enviada")) {
    const i = nova.findIndex((r) => r.id === "numero_errado" || r.id === "sem_whatsapp");
    nova.splice(i >= 0 ? i : nova.length, 0, {
      id: "mensagem_enviada",
      rotulo: "Mensagem enviada",
      ativo: true,
      proximo: "Ver se respondeu a mensagem",
      diasUteis: 1,
      ...(porLigacao ? { meio: "whatsapp" as const } : {}),
    });
  }
  if (!nova.some((r) => r.id === "qualificado")) {
    const i = nova.findIndex((r) => r.id === "conversa");
    nova.splice(i >= 0 ? i : nova.length, 0, {
      id: "qualificado",
      rotulo: "Lead qualificado",
      ativo: true,
      resultado: `${porLigacao ? "Atendeu" : "Respondeu"} — lead qualificado`,
      proximo: "Marcar a reunião",
      diasUteis: 1,
    });
  }
  return nova;
}

/** O botão "Fazer agendamento", igual em todos os tipos de prospecção. */
const agendamento = (respondeu: "Atendeu" | "Respondeu"): ResultadoDaProspeccao => ({
  id: "agendamento",
  rotulo: "Fazer agendamento",
  ativo: true,
  resultado: `${respondeu} — reunião agendada`,
  proximo: "Reunião marcada na agenda",
  agenda: true,
});

/** Põe o "Fazer agendamento" antes do "Pediu retorno" (ou no fim), sem repetir. */
function comAgendamento(
  lista: readonly ResultadoDaProspeccao[],
  tipo: TipoDeProspeccao,
): ResultadoDaProspeccao[] {
  if (lista.some((r) => r.agenda)) return [...lista];
  const i = lista.findIndex((r) => r.id === "retornar");
  const nova = [...lista];
  nova.splice(
    i >= 0 ? i : lista.length,
    0,
    agendamento(tipo === "ligacao" || tipo === "outro" ? "Atendeu" : "Respondeu"),
  );
  return nova;
}

export interface ConfigDaProspeccao {
  fila: CriteriosDaFila;
  /** Quantos leads trabalhar na sessão (0 = a lista toda). */
  quantidade: number;
  tipo: TipoDeProspeccao;
  /** "auto" (a da campanha do lead que combina com o tipo), "nenhuma" ou o id de uma abordagem. */
  abordagemId: string;
  propriedades: Record<PropriedadeDaProspeccao, boolean>;
  resultadosPorTipo: Record<TipoDeProspeccao, ResultadoDaProspeccao[]>;
}

const tudo = <K extends string>(chaves: readonly K[], v: boolean) =>
  Object.fromEntries(chaves.map((k) => [k, v])) as Record<K, boolean>;

/** As propriedades que fazem sentido para cada tipo de prospecção. */
export function propriedadesDoTipo(
  tipo: TipoDeProspeccao,
): Record<PropriedadeDaProspeccao, boolean> {
  const base = {
    ...tudo(PROPRIEDADES_DA_PROSPECCAO, false),
    ficha: true,
    tentativas: true,
    proximaAcao: true,
    comentarios: true,
  };
  if (tipo === "ligacao")
    return { ...base, telefone: true, ligar: true, inbox: true, melhorHorario: true };
  if (tipo === "whatsapp") return { ...base, telefone: true, whatsapp: true, inbox: true };
  if (tipo === "instagram") return { ...base, instagram: true, whatsapp: true };
  return { ...base, telefone: true, ligar: true, whatsapp: true, instagram: true, inbox: true };
}

const dosPadroes = (): ResultadoDaProspeccao[] =>
  RESULTADOS_RAPIDOS.map((r) => ({ ...r, ativo: true }) as ResultadoDaProspeccao);

/** Os resultados de partida de cada tipo (o usuário muda à vontade na configuração). */
export function resultadosPadraoDoTipo(tipo: TipoDeProspeccao): ResultadoDaProspeccao[] {
  return comMensagemEQualificado(comAgendamento(semAgendamento(tipo), tipo), tipo).map(
    comAutomacao,
  );
}

function semAgendamento(tipo: TipoDeProspeccao): ResultadoDaProspeccao[] {
  if (tipo === "whatsapp") {
    return [
      {
        id: "sem_resposta",
        rotulo: "Sem resposta",
        ativo: true,
        proximo: "Chamar de novo no WhatsApp",
        diasUteis: 1,
      },
      {
        id: "sem_whatsapp",
        rotulo: "Sem WhatsApp",
        ativo: true,
        proximo: "Conferir o telefone do lead",
        diasUteis: 0,
      },
      {
        id: "decisor",
        rotulo: "Falou o decisor",
        ativo: true,
        resultado: "Respondeu — falou com o decisor",
        proximo: "Seguir o combinado na conversa",
        diasUteis: 1,
        exigeComentario: true,
      },
      {
        id: "conversa",
        rotulo: "Respondeu",
        ativo: true,
        resultado: "Respondeu — conversa positiva",
        proximo: "Seguir o combinado na conversa",
        diasUteis: 1,
        exigeComentario: true,
      },
      {
        id: "retornar",
        rotulo: "Pediu retorno",
        ativo: true,
        resultado: "Respondeu — pediu para retornar",
        proximo: "Retornar a conversa",
        pedeData: true,
        exigeComentario: true,
      },
      {
        id: "sem_interesse",
        rotulo: "Sem interesse",
        ativo: true,
        resultado: "Respondeu — sem interesse",
        perde: true,
        exigeComentario: true,
      },
    ];
  }
  if (tipo === "instagram") {
    return [
      {
        id: "dm_enviada",
        rotulo: "Mensagem enviada",
        ativo: true,
        proximo: "Ver se respondeu no Instagram",
        diasUteis: 2,
      },
      {
        id: "decisor",
        rotulo: "Falou o decisor",
        ativo: true,
        resultado: "Respondeu — falou com o decisor",
        proximo: "Seguir o combinado na conversa",
        diasUteis: 1,
        exigeComentario: true,
      },
      {
        id: "conversa",
        rotulo: "Respondeu",
        ativo: true,
        resultado: "Respondeu — conversa positiva",
        proximo: "Seguir o combinado na conversa",
        diasUteis: 1,
        exigeComentario: true,
      },
      {
        id: "retornar",
        rotulo: "Pediu retorno",
        ativo: true,
        resultado: "Respondeu — pediu para retornar",
        proximo: "Retornar a conversa",
        pedeData: true,
        exigeComentario: true,
      },
      {
        id: "sem_interesse",
        rotulo: "Sem interesse",
        ativo: true,
        resultado: "Respondeu — sem interesse",
        perde: true,
        exigeComentario: true,
      },
    ];
  }
  return dosPadroes();
}

/** Os botões de resultado ATIVOS do tipo em uso, na ordem dos atalhos. */
export function resultadosAtivosDaConfig(c: ConfigDaProspeccao): ResultadoDaProspeccao[] {
  return (c.resultadosPorTipo[c.tipo] ?? []).filter((r) => r.ativo && r.rotulo.trim() !== "");
}

const resultadosDeFabrica = (): Record<TipoDeProspeccao, ResultadoDaProspeccao[]> => ({
  ligacao: resultadosPadraoDoTipo("ligacao"),
  whatsapp: resultadosPadraoDoTipo("whatsapp"),
  instagram: resultadosPadraoDoTipo("instagram"),
  outro: resultadosPadraoDoTipo("outro"),
});

export const CONFIG_PADRAO_DA_PROSPECCAO: ConfigDaProspeccao = {
  fila: CRITERIOS_PADRAO_DA_FILA,
  quantidade: 0,
  tipo: "ligacao",
  abordagemId: "auto",
  propriedades: propriedadesDoTipo("ligacao"),
  resultadosPorTipo: resultadosDeFabrica(),
};

const CHAVE = "m1.prospeccao.config.v1";
/**
 * 2 = já ganhou o "Fazer agendamento"; 3 = já ganhou "Mensagem enviada", "Lead qualificado" e o que
 * cada resultado muda sozinho (quem tirou algo depois disso fica sem ele).
 */
const VERSAO = 3;

export function carregarConfigDaProspeccao(): ConfigDaProspeccao {
  try {
    const bruto = typeof window === "undefined" ? null : window.localStorage.getItem(CHAVE);
    if (!bruto) return CONFIG_PADRAO_DA_PROSPECCAO;
    const o = JSON.parse(bruto) as Partial<ConfigDaProspeccao>;
    const d = CONFIG_PADRAO_DA_PROSPECCAO;
    const antigo = (o as { atalhos?: Record<string, boolean> }).atalhos;
    const guardados = o.resultadosPorTipo;
    const resultadosPorTipo = resultadosDeFabrica();
    for (const tipo of TIPOS_DE_PROSPECCAO) {
      const lista = guardados?.[tipo];
      if (Array.isArray(lista)) {
        resultadosPorTipo[tipo] = lista.filter(
          (r): r is ResultadoDaProspeccao =>
            Boolean(r) && typeof r.id === "string" && typeof r.rotulo === "string",
        );
      } else if (antigo && (tipo === "ligacao" || tipo === "outro")) {
        // Versão anterior: só ligava e desligava os seis botões fixos.
        resultadosPorTipo[tipo] = resultadosPorTipo[tipo].map((r) => ({
          ...r,
          ativo: antigo[r.id] !== false,
        }));
      }
    }
    // Quem já tinha a lista guardada ganha, uma vez só, o "Fazer agendamento".
    const versao = (o as { versao?: number }).versao ?? 1;
    if (versao < 2) {
      for (const tipo of TIPOS_DE_PROSPECCAO)
        resultadosPorTipo[tipo] = comAgendamento(resultadosPorTipo[tipo], tipo);
    }
    if (versao < 3) {
      for (const tipo of TIPOS_DE_PROSPECCAO)
        resultadosPorTipo[tipo] = comMensagemEQualificado(resultadosPorTipo[tipo], tipo).map(
          comAutomacao,
        );
    }
    // Quem já tinha a lista guardada ganha o botão do decisor (a Prospecção conta decisores).
    for (const tipo of TIPOS_DE_PROSPECCAO) {
      const lista = resultadosPorTipo[tipo];
      if (lista.length > 0 && !lista.some((r) => r.id === "decisor")) {
        const novo = resultadosPadraoDoTipo(tipo).find((r) => r.id === "decisor");
        if (novo) {
          const i = lista.findIndex((r) => r.id === "conversa");
          lista.splice(i >= 0 ? i : lista.length, 0, novo);
        }
      }
    }
    return {
      fila: { ...d.fila, ...(o.fila ?? {}) },
      quantidade: Number.isFinite(o.quantidade) ? Math.max(0, Number(o.quantidade)) : d.quantidade,
      tipo: TIPOS_DE_PROSPECCAO.includes(o.tipo as TipoDeProspeccao)
        ? (o.tipo as TipoDeProspeccao)
        : d.tipo,
      abordagemId: typeof o.abordagemId === "string" ? o.abordagemId : d.abordagemId,
      propriedades: { ...d.propriedades, ...(o.propriedades ?? {}) },
      resultadosPorTipo,
    };
  } catch {
    return CONFIG_PADRAO_DA_PROSPECCAO;
  }
}

export function salvarConfigDaProspeccao(c: ConfigDaProspeccao): void {
  try {
    window.localStorage.setItem(CHAVE, JSON.stringify({ ...c, versao: VERSAO }));
  } catch {
    /* o navegador pode bloquear: a escolha vale só nesta sessão */
  }
}
