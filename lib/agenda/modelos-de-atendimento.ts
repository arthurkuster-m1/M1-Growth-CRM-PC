import {
  ROTEIRO_DE_VENDAS,
  modeloDoAtendimento,
  type ModeloDeAtendimento,
} from "@/lib/agenda/atendimentos";
import { lerDocumento, type Documento } from "@/lib/anotacoes/documento";

/**
 * A PÁGINA DE ATENDIMENTO de cada tipo de compromisso: qual modelo abre, quais blocos aparecem e o
 * roteiro (passos com dica) que o atendente segue. Mora em `organizations.settings.atendimento_por_tipo`,
 * por tipo; sem configuração, vale o padrão do modelo (reunião de vendas ou atendimento simples).
 */
export interface PassoDoRoteiro {
  titulo: string;
  dica: string;
}

export interface BlocosDoAtendimento {
  /** O roteiro com passos para marcar. */
  roteiro: boolean;
  /** O espaço de anotações do atendimento. */
  anotacoes: boolean;
  /** A oportunidade, a venda e as parcelas dentro do compromisso. */
  oportunidade: boolean;
  /** O botão "Responder objeção", que mostra a resposta na hora (`RespostaNaHora.tsx`). */
  ia: boolean;
}

export interface ModeloDeAtendimentoDoTipo {
  modelo: ModeloDeAtendimento;
  blocos: BlocosDoAtendimento;
  roteiro: PassoDoRoteiro[];
  /**
   * O roteiro escolhido para este tipo, da biblioteca de Vendas › Roteiro (`lib/vendas/roteiros.ts`), ou `null` =
   * sem roteiro. O texto NÃO fica gravado aqui: quem lê recebe o do roteiro em `blocos_do_modelo`.
   */
  roteiro_id?: string | null;
  /**
   * O MODELO DE BLOCOS do tipo: o que o editor da página do compromisso traz já preenchido (cada
   * compromisso pode adaptá-lo só para si). Ausente = deriva-se do roteiro (`blocosDoModelo`).
   */
  blocos_do_modelo?: Documento;
}

export const LIMITE_DE_PASSOS = 20;

export function padraoDoModelo(modelo: ModeloDeAtendimento): ModeloDeAtendimentoDoTipo {
  return modelo === "vendas"
    ? {
        modelo,
        blocos: { roteiro: true, anotacoes: true, oportunidade: true, ia: true },
        roteiro: ROTEIRO_DE_VENDAS.map((p) => ({ ...p })),
      }
    : {
        modelo,
        blocos: { roteiro: false, anotacoes: true, oportunidade: true, ia: false },
        roteiro: [],
      };
}

const texto = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/** Lê o que está gravado (JSON solto) e devolve um modelo bem formado, ou o padrão do tipo. */
export function lerModeloDoTipo(
  bruto: unknown,
  tipo: { nome?: string | null; slug?: string | null },
): ModeloDeAtendimentoDoTipo {
  const sugerido = modeloDoAtendimento(tipo);
  if (!bruto || typeof bruto !== "object") return padraoDoModelo(sugerido);
  const b = bruto as Record<string, unknown>;
  const modelo: ModeloDeAtendimento =
    b.modelo === "vendas" || b.modelo === "padrao" ? b.modelo : sugerido;
  const base = padraoDoModelo(modelo);
  const bl = (b.blocos && typeof b.blocos === "object" ? b.blocos : {}) as Record<string, unknown>;
  const flag = (k: keyof BlocosDoAtendimento) =>
    typeof bl[k] === "boolean" ? (bl[k] as boolean) : base.blocos[k];
  const passos = Array.isArray(b.roteiro)
    ? (b.roteiro as unknown[])
        .map((p) => {
          const o = (p ?? {}) as Record<string, unknown>;
          return { titulo: texto(o.titulo, 80), dica: texto(o.dica, 300) };
        })
        .filter((p) => p.titulo !== "")
        .slice(0, LIMITE_DE_PASSOS)
    : base.roteiro;
  const gravado = Array.isArray(b.blocos_do_modelo) ? b.blocos_do_modelo : null;
  const doModelo = gravado ? lerDocumento(gravado) : null;
  return {
    modelo,
    blocos: {
      roteiro: flag("roteiro"),
      anotacoes: flag("anotacoes"),
      oportunidade: flag("oportunidade"),
      ia: flag("ia"),
    },
    roteiro: passos,
    // Gravado, mas nada que se entenda: vale o que sai do roteiro.
    ...(doModelo && (doModelo.length > 0 || gravado?.length === 0)
      ? { blocos_do_modelo: doModelo }
      : {}),
  };
}

const titulo = (text: string) => ({
  type: "heading",
  attrs: { level: 2 },
  content: [{ type: "text", text }],
});

const ehTituloDeAnotacoes = (n: Documento[number]) =>
  n.type === "heading" && /^anota/i.test(n.content?.[0]?.text?.trim() ?? "");

/**
 * O documento com que a página do compromisso ABRE: o modelo do tipo e, sem ele, um que sai do
 * roteiro (cada passo vira um título com a dica, e um espaço para escrever) ou, no atendimento
 * simples, um espaço de anotações.
 */
export function blocosDoModelo(cfg: ModeloDeAtendimentoDoTipo): Documento {
  if (cfg.blocos_do_modelo) {
    const doc = cfg.blocos_do_modelo;
    // O roteiro serve a vários tipos: o espaço de anotações é do tipo, e entra depois das falas.
    return cfg.roteiro_id && cfg.blocos.anotacoes && !doc.some(ehTituloDeAnotacoes)
      ? [...doc, titulo("Anotações"), { type: "paragraph" }]
      : doc;
  }
  const saida: Documento = [];
  if (cfg.blocos.roteiro) {
    for (const passo of cfg.roteiro) {
      saida.push(titulo(passo.titulo));
      if (passo.dica) {
        saida.push({ type: "paragraph", content: [{ type: "text", text: passo.dica }] });
      }
      saida.push({ type: "paragraph" });
    }
  }
  if (cfg.blocos.anotacoes || saida.length === 0) {
    saida.push(titulo("Anotações"), { type: "paragraph" });
  }
  return saida;
}
