/** Um armazém + um sincronizador por pessoa e empresa, criados quando alguém precisa. */
import { Armazem } from "./armazem";
import { abrirBanco, nomeDoBanco, PREFIXO_DO_BANCO } from "./banco";
import { criarServidorDaApi, enviarPreferencia } from "./servidorApi";
import { Sincronizador } from "./sincronizador";

export interface Anotacoes {
  armazem: Armazem;
  sync: Sincronizador;
}
export interface Dono {
  userId: string;
  orgId: string;
  /** Acesso de suporte: nada do cliente é guardado no aparelho de quem atende. */
  semGuardar?: boolean;
}

const abertas = new Map<string, Promise<Anotacoes>>();
let atual: Anotacoes | null = null;
const esperando = new Set<() => void>();

/** A última aberta nesta aba (para quem não sabe quem está logado: o aviso, o lápis). */
export const anotacoesAtuais = (): Anotacoes | null => atual;
export function aoAbrirAnotacoes(f: () => void): () => void {
  esperando.add(f);
  return () => {
    esperando.delete(f);
  };
}

export function obterAnotacoes({ userId, orgId, semGuardar }: Dono): Promise<Anotacoes> {
  const chave = `${userId}:${orgId}:${semGuardar ? "suporte" : ""}`;
  let p = abertas.get(chave);
  if (!p) {
    p = (async () => {
      const banco = semGuardar ? null : await abrirBanco(nomeDoBanco(userId, orgId));
      const armazem = await Armazem.abrir(banco);
      const sync = new Sincronizador(armazem, criarServidorDaApi(orgId), { enviarPreferencia });
      sync.iniciar();
      return { armazem, sync };
    })();
    abertas.set(chave, p);
    p.catch(() => abertas.delete(chave));
  }
  void p.then(
    (a) => {
      atual = a;
      for (const f of [...esperando]) f();
    },
    () => undefined,
  );
  return p;
}

/**
 * Ao sair da conta: tenta enviar o que falta e apaga do aparelho as anotações desta pessoa. O que
 * ainda NÃO subiu (saiu sem internet) fica guardado, para não perder texto.
 */
export async function esquecerAnotacoes(userId: string, prazoMs = 4_000): Promise<void> {
  for (const [chave, promessa] of [...abertas]) {
    const [dono] = chave.split(":");
    if (dono !== userId) continue;
    abertas.delete(chave);
    try {
      const { armazem, sync } = await promessa;
      if (armazem.pendentes() > 0) {
        await Promise.race([sync.sincronizar(), new Promise((r) => setTimeout(r, prazoMs))]);
      }
      sync.parar();
      await armazem.pronto();
    } catch {
      /* nada aberto */
    }
  }
  atual = null;
  if (typeof indexedDB === "undefined" || !indexedDB.databases) return;
  for (const { name } of await indexedDB.databases()) {
    if (!name?.startsWith(`${PREFIXO_DO_BANCO}${userId}-`)) continue;
    // vale para todas as empresas, abertas ou não nesta aba: com texto por enviar, fica
    const guardado = await Armazem.abrir(await abrirBanco(name));
    if (guardado.pendentes() === 0) indexedDB.deleteDatabase(name);
  }
}

/** Só para os testes: esquece o que está aberto nesta aba. */
export function zerarSessoes() {
  for (const p of abertas.values())
    void p.then(
      (a) => a.sync.parar(),
      () => undefined,
    );
  abertas.clear();
  atual = null;
}
