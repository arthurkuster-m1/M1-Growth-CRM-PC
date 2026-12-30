/**
 * A BIBLIOTECA DE ROTEIROS da empresa. Cada roteiro existe uma vez só, em `organizations.settings.roteiros_de_venda`;
 * o tipo de agendamento guarda qual deles usa (`atendimento_por_tipo[tipo].roteiro_id`). Assim, o que se estuda em
 * Vendas › Roteiro é o que aparece na reunião. O texto que antes ficava dentro do tipo vira um roteiro ao ser lido,
 * com o id do próprio tipo, e passa a ser gravado assim na primeira mudança. Funções PURAS.
 */
import { z } from "zod";

import {
  blocosDoModelo,
  lerModeloDoTipo,
  padraoDoModelo,
  type ModeloDeAtendimentoDoTipo,
} from "@/lib/agenda/modelos-de-atendimento";
import { textoDoDocumento } from "@/lib/anotacoes/busca";
import {
  documentoOuBlocosSchema,
  lerDocumento,
  type Documento,
  type NoDoDocumento,
} from "@/lib/anotacoes/documento";

import { METODOS } from "./metodos";
import { documentoDasEtapas, etapasDoDocumento, type EtapaDoRoteiro } from "./roteiro";
import { ROTEIRO_BASICO, ROTEIROS_PRONTOS, roteiroPronto } from "./roteiros-prontos";

export const LIMITE_DE_ROTEIROS = 40;
/** O `settings` da empresa é lido a cada página: um roteiro com um livro dentro deixaria tudo lento. */
export const TAMANHO_DO_ROTEIRO = 120_000;

export const roteiroSchema = z
  .object({
    nome: z.string().trim().min(1).max(80),
    metodo: z.enum(METODOS.map((m) => m.id)).nullable(),
    documento: documentoOuBlocosSchema,
  })
  .strict();
export type TextoDoRoteiro = z.infer<typeof roteiroSchema>;
export interface RoteiroDaEmpresa extends TextoDoRoteiro {
  id: string;
}

export interface TipoDaAgenda {
  id: string;
  nome: string;
  slug?: string | null;
}
export interface Biblioteca {
  roteiros: RoteiroDaEmpresa[];
  /** Cada tipo, já com o texto do roteiro que ele usa. */
  modelos: Record<string, ModeloDeAtendimentoDoTipo>;
}

type Bruto = Record<string, unknown>;
const mapa = (v: unknown): Bruto =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Bruto) : {};

const documentoDe = (roteiros: readonly RoteiroDaEmpresa[], id: string): Documento | null => {
  const pronto = roteiroPronto(id);
  return pronto
    ? documentoDasEtapas(pronto.etapas)
    : (roteiros.find((r) => r.id === id)?.documento ?? null);
};

/** O tipo com o roteiro escolhido; `null` = sem roteiro. Um roteiro que não existe mais vira o básico. */
export function comRoteiro(
  m: ModeloDeAtendimentoDoTipo,
  id: string | null,
  roteiros: readonly RoteiroDaEmpresa[],
): ModeloDeAtendimentoDoTipo {
  const { modelo, blocos } = m;
  if (id === null) return { modelo, blocos, roteiro: [], roteiro_id: null };
  const doc = documentoDe(roteiros, id);
  if (!doc) return comRoteiro(m, modelo === "vendas" ? ROTEIRO_BASICO : null, roteiros);
  return { modelo, blocos, roteiro: [], roteiro_id: id, blocos_do_modelo: doc };
}

const SO_TEXTO = new Set(["heading", "paragraph", "text", "hardBreak"]);
const soTexto = (nos: readonly NoDoDocumento[]): boolean =>
  nos.every((n) => SO_TEXTO.has(n.type) && soTexto(n.content ?? []));
/** O que está escrito, sem o espaço de anotações que o app põe sozinho. */
const escrito = (doc: Documento) =>
  soTexto(doc)
    ? textoDoDocumento(doc)
        .replace(/^Anotações$/gm, "")
        .replace(/\s+/g, " ")
        .trim()
    : null;
const DO_APP = escrito(blocosDoModelo(padraoDoModelo("vendas")));

function lerRoteiros(bruto: unknown): RoteiroDaEmpresa[] {
  if (!Array.isArray(bruto)) return [];
  return bruto.flatMap((r): RoteiroDaEmpresa[] => {
    const { id, nome, metodo, documento } = mapa(r);
    if (typeof id !== "string" || typeof nome !== "string" || !id || !nome) return [];
    return [
      {
        id,
        nome,
        metodo: METODOS.find((m) => m.id === metodo)?.id ?? null,
        documento: lerDocumento(Array.isArray(documento) ? documento : []),
      },
    ];
  });
}

export function lerBiblioteca(settings: unknown, tipos: readonly TipoDaAgenda[]): Biblioteca {
  const roteiros = lerRoteiros(mapa(settings).roteiros_de_venda);
  const porTipo = mapa(mapa(settings).atendimento_por_tipo);
  const modelos: Biblioteca["modelos"] = {};
  for (const tipo of tipos) {
    const gravado = mapa(porTipo[tipo.id]);
    const m = lerModeloDoTipo(porTipo[tipo.id], tipo);
    const inicial = m.modelo === "vendas" && m.blocos.roteiro ? ROTEIRO_BASICO : null;
    let id: string | null;
    if (gravado.roteiro_id === null || typeof gravado.roteiro_id === "string") {
      id = gravado.roteiro_id;
    } else {
      const doc = blocosDoModelo(m);
      const texto = escrito(doc);
      if (texto === DO_APP) id = inicial;
      else if (texto === "") id = porTipo[tipo.id] && gravado.blocos_do_modelo ? null : inicial;
      else {
        id = tipo.id;
        if (!roteiros.some((r) => r.id === id))
          roteiros.push({ id, nome: tipo.nome.slice(0, 80), metodo: null, documento: doc });
      }
    }
    modelos[tipo.id] = comRoteiro(m, id, roteiros);
  }
  return { roteiros, modelos };
}

/** O `settings` com a biblioteca mudada. O tipo em que ninguém mexeu continua seguindo o padrão do app. */
export function gravarBiblioteca(
  settings: unknown,
  antes: Biblioteca,
  depois: Biblioteca,
): Record<string, unknown> {
  const porTipo = { ...mapa(mapa(settings).atendimento_por_tipo) };
  for (const [id, m] of Object.entries(depois.modelos))
    if (id in porTipo || m !== antes.modelos[id])
      porTipo[id] = { modelo: m.modelo, blocos: m.blocos, roteiro_id: m.roteiro_id ?? null };
  return {
    ...mapa(settings),
    roteiros_de_venda: depois.roteiros,
    atendimento_por_tipo: porTipo,
  };
}

export const guardarRoteiro = (b: Biblioteca, r: RoteiroDaEmpresa): Biblioteca => ({
  ...b,
  roteiros: b.roteiros.some((x) => x.id === r.id)
    ? b.roteiros.map((x) => (x.id === r.id ? r : x))
    : [r, ...b.roteiros],
});

/** Quem usava o roteiro apagado volta para o básico (reunião de vendas) ou fica sem roteiro. */
export function apagarRoteiro(b: Biblioteca, id: string): Biblioteca {
  const roteiros = b.roteiros.filter((r) => r.id !== id);
  return {
    roteiros,
    modelos: Object.fromEntries(
      Object.entries(b.modelos).map(([tipo, m]) => [
        tipo,
        m.roteiro_id === id ? comRoteiro(m, id, roteiros) : m,
      ]),
    ),
  };
}

// ─── na tela ──────────────────────────────────────────────────────────────────────────────────

export interface RoteirosDaAgenda extends Biblioteca {
  tipos: { id: string; nome: string }[];
}
export interface RoteiroNaTela extends RoteiroDaEmpresa {
  /** Vem com o app: não se edita, cria-se um em cima. */
  pronto: boolean;
  resumo: string | null;
  etapas: readonly EtapaDoRoteiro[];
  /** Os tipos de agendamento em que ele aparece. */
  tipos: { id: string; nome: string }[];
}

/** Os da empresa, com os que estão em uso na frente, e os prontos. */
export function roteirosNaTela(d: RoteirosDaAgenda): {
  meus: RoteiroNaTela[];
  prontos: RoteiroNaTela[];
} {
  const tiposDe = (id: string) => d.tipos.filter((t) => d.modelos[t.id]?.roteiro_id === id);
  const meus = d.roteiros.map((r) => ({
    ...r,
    pronto: false,
    resumo: null,
    etapas: etapasDoDocumento(r.documento),
    tipos: tiposDe(r.id),
  }));
  return {
    meus: meus.sort((a, b) => Number(b.tipos.length > 0) - Number(a.tipos.length > 0)),
    prontos: ROTEIROS_PRONTOS.map((r) => ({
      ...r,
      pronto: true,
      documento: documentoDasEtapas(r.etapas),
      tipos: tiposDe(r.id),
    })),
  };
}

/** O roteiro da reunião de vendas: o que as lições mostram. */
export function roteiroPrincipal(d: RoteirosDaAgenda): RoteiroNaTela {
  const { meus, prontos } = roteirosNaTela(d);
  const todos = [...meus, ...prontos];
  const emUso = todos.find((r) => r.tipos.some((t) => d.modelos[t.id]?.modelo === "vendas"));
  return emUso ?? prontos.find((r) => r.id === ROTEIRO_BASICO)!;
}
