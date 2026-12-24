/**
 * VERIFICAR AS MIGRATIONS DO GUIA — o que cada uma criou, para a tela dizer quais já estão no banco
 * (a consulta roda no banco REAL da instalação, com a chave de serviço). Cada item é uma tabela ou
 * uma coluna: se a consulta responde, a migration foi aplicada; se dá erro, falta.
 */
import { createAdminClient } from "@/lib/supabase/admin";

export interface ItemDeMigration {
  /** O número da migration (0708…). */
  migration: string;
  /** O que ela faz, em português. */
  titulo: string;
  tabela: string;
  /** Uma coluna que a migration criou (quando ela só acrescenta coluna). */
  coluna?: string;
}

export const MIGRATIONS_DO_GUIA: readonly ItemDeMigration[] = [
  { migration: "0708", titulo: "Perguntas iniciais e marcas da trilha", tabela: "guia_onboarding" },
  {
    migration: "0708",
    titulo: "Perguntas iniciais e marcas da trilha",
    tabela: "guia_trilha_marcas",
  },
  {
    migration: "0709",
    titulo: "Tarefas geradas e início das fases",
    tabela: "guia_trilha_tarefas",
  },
  { migration: "0709", titulo: "Tarefas geradas e início das fases", tabela: "guia_trilha_fases" },
  { migration: "0710", titulo: "Motores de aquisição", tabela: "guia_motores" },
  { migration: "0711", titulo: "Raio-X editado à mão", tabela: "guia_raio_x_campos" },
  { migration: "0712", titulo: "Chaves de IA da agência", tabela: "plataforma_ia_chaves" },
  { migration: "0712", titulo: "Chaves de IA da agência", tabela: "plataforma_ia_chaves_clientes" },
  { migration: "0713", titulo: "Estudos com IA e uso", tabela: "guia_estudos" },
  { migration: "0713", titulo: "Estudos com IA e uso", tabela: "guia_estudos_ia_uso" },
  {
    migration: "0714",
    titulo: "Modelo por chave e pesquisa na web",
    tabela: "plataforma_ia_chaves",
    coluna: "modelo",
  },
  {
    migration: "0714",
    titulo: "Modelo por chave e pesquisa na web",
    tabela: "guia_estudos_ia_uso",
    coluna: "com_pesquisa",
  },
  { migration: "0715", titulo: "Rascunho do cronograma", tabela: "guia_cronograma_rascunho" },
  {
    migration: "0716",
    titulo: "Configuração do Guia (padrão da agência)",
    tabela: "plataforma_guia_acoes",
  },
  {
    migration: "0717",
    titulo: "Ordem das tarefas",
    tabela: "plataforma_guia_acoes",
    coluna: "posicao",
  },
  {
    migration: "0718",
    titulo: "Configuração do Guia por empresa",
    tabela: "guia_acoes_da_empresa",
  },
  { migration: "0737", titulo: "Ordem das tarefas em cada empresa", tabela: "guia_trilha_ordem" },
  {
    migration: "0739",
    titulo: "Prompts editados pela agência",
    tabela: "plataforma_guia_prompts",
  },
];

export interface ResultadoDeMigration {
  migration: string;
  titulo: string;
  /** `true` = todos os itens desta migration estão no banco. */
  aplicada: boolean;
  /** O que faltou (tabela ou tabela.coluna). */
  faltando: string[];
}

/** Junta os itens por migration: só conta como aplicada se TODOS os itens dela existem. */
export function resumirPorMigration(
  itens: ReadonlyArray<ItemDeMigration & { existe: boolean }>,
): ResultadoDeMigration[] {
  const porNumero = new Map<string, ResultadoDeMigration>();
  for (const i of itens) {
    const r = porNumero.get(i.migration) ?? {
      migration: i.migration,
      titulo: i.titulo,
      aplicada: true,
      faltando: [],
    };
    if (!i.existe) {
      r.aplicada = false;
      r.faltando.push(i.coluna ? `${i.tabela}.${i.coluna}` : i.tabela);
    }
    porNumero.set(i.migration, r);
  }
  return [...porNumero.values()].sort((a, b) => a.migration.localeCompare(b.migration));
}

/** Pergunta ao banco, item por item (consulta de contagem sem ler dado nenhum). */
export async function verificarMigrationsDoGuia(): Promise<ResultadoDeMigration[]> {
  const admin = createAdminClient();
  const itens = await Promise.all(
    MIGRATIONS_DO_GUIA.map(async (i) => {
      const { error } = await admin
        .from(i.tabela)
        .select(i.coluna ?? "*", { count: "exact", head: true })
        .limit(1);
      return { ...i, existe: !error };
    }),
  );
  return resumirPorMigration(itens);
}
