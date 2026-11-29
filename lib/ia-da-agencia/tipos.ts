/**
 * A IA DA AGÊNCIA — tipos e regras PURAS. A agência tem uma ou mais chaves de IA; cada cliente usa uma
 * delas nos trabalhos de IA da agência (por exemplo, preencher os estudos do Guia). As chaves ficam
 * cifradas no servidor (`servidor.ts`); aqui só o que a tela e as rotas compartilham.
 */
import { z } from "zod";

/** Os provedores que a agência pode cadastrar (os que escrevem texto e têm validador de chave). */
export const PROVEDORES_DA_AGENCIA = [
  { id: "anthropic", rotulo: "Anthropic (Claude)", prefixo: "sk-ant-" },
  { id: "openai", rotulo: "OpenAI (GPT)", prefixo: "sk-" },
  { id: "google", rotulo: "Google (Gemini)", prefixo: "AIza" },
  { id: "openrouter", rotulo: "OpenRouter", prefixo: "sk-or-" },
] as const;
export type ProvedorDaAgencia = (typeof PROVEDORES_DA_AGENCIA)[number]["id"];
const IDS = PROVEDORES_DA_AGENCIA.map((p) => p.id) as [ProvedorDaAgencia, ...ProvedorDaAgencia[]];

export const rotuloDoProvedor = (id: string): string =>
  PROVEDORES_DA_AGENCIA.find((p) => p.id === id)?.rotulo ?? id;

/** O provedor tem busca na web própria (a OpenRouter, não)? */
export const provedorTemPesquisa = (id: string): boolean => id !== "openrouter";

/** Uma chave nova: o texto nunca tem espaço dentro e cabe no que os provedores emitem. */
export const novaChaveSchema = z
  .object({
    provider: z.enum(IDS),
    label: z.string().trim().min(1).max(60),
    apiKey: z
      .string()
      .trim()
      .min(20)
      .max(400)
      .regex(/^\S+$/, { message: "A chave não pode ter espaço." }),
    tetoMensalCents: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
    modelo: z.string().trim().min(1).max(100).nullable().optional(),
  })
  .strict();

/** O que dá para mudar numa chave que já existe. A chave em si NÃO muda: cadastra-se outra. */
export const alterarChaveSchema = z
  .object({
    ativa: z.boolean().optional(),
    label: z.string().trim().min(1).max(60).optional(),
    tetoMensalCents: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
    modelo: z.string().trim().min(1).max(100).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nada para alterar." });

export const atribuicaoSchema = z
  .object({ organizationId: z.string().uuid(), chaveId: z.string().uuid().nullable() })
  .strict();

/** Uma chave como a tela a vê: NUNCA o texto da chave, só os últimos dígitos. */
export interface ChaveDaAgencia {
  id: string;
  provider: ProvedorDaAgencia;
  label: string;
  ultimos4: string;
  ativa: boolean;
  validadaEm: string | null;
  tetoMensalCents: number | null;
  /** O modelo desta chave; nulo = o padrão do provedor. */
  modelo: string | null;
  criadaEm: string;
  /** Quantos clientes usam esta chave. */
  clientes: number;
}

export interface ClienteComChave {
  organizationId: string;
  nome: string;
  chaveId: string | null;
  /** Gasto de IA da empresa neste mês, em centavos. */
  custoMesCents: number;
}

export type SituacaoDoCliente = "sem_chave" | "chave_inativa" | "ok";

/** O cliente pode rodar IA da agência? Sem chave ou com a chave desligada, não. */
export function situacaoDoCliente(
  cliente: Pick<ClienteComChave, "chaveId">,
  chaves: readonly Pick<ChaveDaAgencia, "id" | "ativa">[],
): SituacaoDoCliente {
  if (!cliente.chaveId) return "sem_chave";
  const chave = chaves.find((c) => c.id === cliente.chaveId);
  return chave?.ativa ? "ok" : "chave_inativa";
}

/** O resumo que a tela mostra: quantos clientes estão prontos e quantos precisam de atenção. */
export function resumoDosClientes(
  clientes: readonly ClienteComChave[],
  chaves: readonly Pick<ChaveDaAgencia, "id" | "ativa">[],
): Record<SituacaoDoCliente, number> {
  const r: Record<SituacaoDoCliente, number> = { ok: 0, sem_chave: 0, chave_inativa: 0 };
  for (const c of clientes) r[situacaoDoCliente(c, chaves)]++;
  return r;
}
