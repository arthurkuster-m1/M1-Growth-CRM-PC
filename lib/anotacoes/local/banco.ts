/**
 * IndexedDB mínimo, em promessas (sem biblioteca). Um banco por pessoa e por empresa (ver `nomeDoBanco`), três áreas:
 * `paginas` (resumo de cada página + marcas do que falta sincronizar), `blocos` (o conteúdo, separado para a lista abrir leve) e `meta` (chave/valor).
 * Se o navegador não tiver IndexedDB (ou recusar, como em janela privada), `abrirBanco` devolve `null` e o app segue só com a memória + servidor.
 */
export type Area = "paginas" | "blocos" | "meta";
const AREAS: Area[] = ["paginas", "blocos", "meta"];

export interface Banco {
  ler<T>(area: Area, chave: string): Promise<T | undefined>;
  gravar(area: Area, chave: string, valor: unknown): Promise<void>;
  gravarVarios(itens: { area: Area; chave: string; valor: unknown }[]): Promise<void>;
  apagar(area: Area, chave: string): Promise<void>;
  todos<T>(area: Area): Promise<T[]>;
  limpar(): Promise<void>;
}

const promessa = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((ok, erro) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
const fim = (t: IDBTransaction): Promise<void> =>
  new Promise((ok, erro) => {
    t.oncomplete = () => ok();
    t.onerror = () => erro(t.error);
    t.onabort = () => erro(t.error);
  });

export async function abrirBanco(nome: string): Promise<Banco | null> {
  if (typeof indexedDB === "undefined") return null;
  try {
    const db = await new Promise<IDBDatabase>((ok, erro) => {
      const r = indexedDB.open(nome, 1);
      r.onupgradeneeded = () => {
        for (const a of AREAS)
          if (!r.result.objectStoreNames.contains(a)) r.result.createObjectStore(a);
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
      r.onblocked = () => erro(new Error("IndexedDB bloqueado"));
    });
    // permite apagar o banco ao sair da conta, mesmo com esta aba ainda ligada a ele
    db.onversionchange = () => db.close();
    return {
      ler: async <T>(area: Area, chave: string) =>
        (await promessa(db.transaction(area).objectStore(area).get(chave))) as T | undefined,
      gravar: async (area, chave, valor) => {
        const t = db.transaction(area, "readwrite");
        t.objectStore(area).put(valor, chave);
        await fim(t);
      },
      gravarVarios: async (itens) => {
        if (!itens.length) return;
        const t = db.transaction([...new Set(itens.map((i) => i.area))], "readwrite");
        for (const i of itens) t.objectStore(i.area).put(i.valor, i.chave);
        await fim(t);
      },
      apagar: async (area, chave) => {
        const t = db.transaction(area, "readwrite");
        t.objectStore(area).delete(chave);
        await fim(t);
      },
      todos: async <T>(area: Area) =>
        (await promessa(db.transaction(area).objectStore(area).getAll())) as T[],
      limpar: async () => {
        const t = db.transaction(AREAS, "readwrite");
        for (const a of AREAS) t.objectStore(a).clear();
        await fim(t);
      },
    };
  } catch {
    return null;
  }
}

export const PREFIXO_DO_BANCO = "m1-anotacoes-";
export const nomeDoBanco = (userId: string, orgId: string) =>
  `${PREFIXO_DO_BANCO}${userId}-${orgId}`;
