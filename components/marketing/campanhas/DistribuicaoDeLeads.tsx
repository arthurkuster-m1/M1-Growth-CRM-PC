"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { SecaoDeDetalhe } from "@/components/marketing/campanhas/visual/Pecas";
import { Switch } from "@/components/ui/switch";
import { apiClient } from "@/lib/api/client";
import { UsersThree } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

type Modo = "igual" | "menos_abertos";
interface Pessoa {
  user_id: string;
  nome: string | null;
  participa: boolean;
  peso: number;
  pausado: boolean;
  recebidos: number;
  abertos: number;
}
interface Config {
  disponivel: boolean;
  ativa: boolean;
  modo: Modo;
  pessoas: Pessoa[];
}

const MODOS: ReadonlyArray<{ id: Modo; rotulo: string; ajuda: string }> = [
  { id: "igual", rotulo: "Um para cada", ajuda: "Reveza entre a equipe, na ordem." },
  {
    id: "menos_abertos",
    rotulo: "Quem tem menos leads",
    ajuda: "Vai para quem está com menos negócios abertos no CRM.",
  },
];

/**
 * A DISTRIBUIÇÃO DOS LEADS da campanha: cada lead que chega já nasce com um responsável, sem
 * ninguém escolher à mão. Vale para qualquer entrada (webhook, formulário, WhatsApp, planilha),
 * porque todas passam pela campanha. Cada mudança grava na hora.
 */
export function DistribuicaoDeLeads({
  campanhaId,
  podeEditar,
}: {
  campanhaId: string;
  podeEditar: boolean;
}) {
  const [config, setConfig] = useState<Config | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const url = `/api/v1/demand-campaigns/${campanhaId}/distribuicao`;

  const carregar = useCallback(async () => {
    try {
      const r = await apiClient.get<{ data: Config }>(url);
      setConfig(r.data);
      setFalhou(false);
    } catch {
      setFalhou(true);
    }
  }, [url]);
  useEffect(() => {
    if (podeEditar) void carregar();
  }, [podeEditar, carregar]);

  if (!podeEditar) return null;

  async function salvar(novo: Config) {
    const antes = config;
    setConfig(novo);
    setSalvando(true);
    try {
      await apiClient.put(url, {
        ativa: novo.ativa,
        modo: novo.modo,
        membros: novo.pessoas
          .filter((p) => p.participa)
          .map(({ user_id, peso, pausado }) => ({ user_id, peso, pausado })),
      });
    } catch (e) {
      setConfig(antes);
      showApiError(e);
    } finally {
      setSalvando(false);
    }
  }
  const mudarPessoa = (id: string, mudanca: Partial<Pessoa>) => {
    if (!config) return;
    const pessoas = config.pessoas.map((p) => (p.user_id === id ? { ...p, ...mudanca } : p));
    // Sem ninguém para receber, ligada ela não faria nada: desliga junto e avisa.
    const sobrou = pessoas.some((p) => p.participa && !p.pausado);
    if (config.ativa && !sobrou) toast.info("Distribuição desligada: ninguém está recebendo.");
    void salvar({ ...config, pessoas, ativa: config.ativa && sobrou });
  };
  const ligar = (ativa: boolean) => {
    if (!config) return;
    // Ligou sem escolher ninguém: começa com a equipe toda.
    const pessoas =
      ativa && !config.pessoas.some((p) => p.participa && !p.pausado)
        ? config.pessoas.map((p) => ({ ...p, participa: true, pausado: false }))
        : config.pessoas;
    void salvar({ ...config, ativa, pessoas });
  };

  const recebendo = config?.pessoas?.filter((p) => p.participa && !p.pausado) ?? [];
  const somaDosPesos = recebendo.reduce((s, p) => s + p.peso, 0);

  return (
    <SecaoDeDetalhe
      titulo="Quem atende os leads"
      icone={UsersThree}
      tom="blue"
      lembrar={false}
      estado={
        config?.disponivel
          ? { texto: config.ativa ? "Ligado" : "Desligado", ligado: config.ativa }
          : undefined
      }
    >
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">
          Cada lead novo desta campanha já chega com um responsável da equipe.
        </p>
        {config?.disponivel ? (
          <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm">
            <span className="max-sm:sr-only">Distribuir</span>
            <Switch
              checked={config.ativa}
              disabled={salvando || config.pessoas.length === 0}
              onCheckedChange={ligar}
              aria-label="Distribuir os leads automaticamente"
            />
          </label>
        ) : null}
      </div>

      {falhou ? (
        <p role="alert" className="text-sm text-error-fg">
          Não consegui carregar a equipe. Atualize a página para tentar de novo.
        </p>
      ) : config === null ? (
        <div className="h-16 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      ) : !config.disponivel ? (
        <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
          Falta atualizar o banco de dados para usar a distribuição (migration 0752).
        </p>
      ) : (
        <>
          {!config.ativa ? (
            <p className="rounded-xl bg-secondary/50 p-3 text-sm text-muted-foreground">
              Desligado: o lead chega sem responsável e alguém escolhe à mão. Ligue para dividir
              sozinho entre a equipe.
            </p>
          ) : null}

          <div role="radiogroup" aria-label="Como dividir" className="grid gap-2 sm:grid-cols-2">
            {MODOS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={config.modo === m.id}
                disabled={salvando}
                onClick={() => void salvar({ ...config, modo: m.id })}
                className={cn(
                  "min-h-11 rounded-xl border p-3 text-left text-sm hover:bg-secondary/60",
                  config.modo === m.id && "border-primary bg-primary/5",
                )}
              >
                <span className="block font-medium">{m.rotulo}</span>
                <span className="block text-muted-foreground">{m.ajuda}</span>
              </button>
            ))}
          </div>

          <ul className="grid grid-cols-1 gap-2">
            {config.pessoas.map((p) => {
              const nome = p.nome ?? "Pessoa sem nome";
              const recebe = p.participa && !p.pausado;
              return (
                <li
                  key={p.user_id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-secondary/50 p-3"
                >
                  <div className="min-w-0 flex-1 basis-44">
                    <p className="truncate text-sm font-medium">{nome}</p>
                    <p className="text-sm text-muted-foreground">
                      {`${p.abertos} em aberto · ${p.recebidos} ${p.recebidos === 1 ? "recebido" : "recebidos"} por aqui`}
                    </p>
                  </div>
                  {recebe && config.modo === "igual" ? (
                    <div
                      role="group"
                      aria-label={`Prioridade de ${nome}`}
                      className="flex items-center gap-1"
                    >
                      <button
                        type="button"
                        disabled={salvando || p.peso <= 1}
                        onClick={() => mudarPessoa(p.user_id, { peso: p.peso - 1 })}
                        aria-label={`Menos leads para ${nome}`}
                        className="grid size-11 place-items-center rounded-lg border bg-card text-base disabled:opacity-40"
                      >
                        −
                      </button>
                      <span className="min-w-24 text-center text-sm tabular-nums">
                        {`${p.peso} de cada ${somaDosPesos}`}
                      </span>
                      <button
                        type="button"
                        disabled={salvando || p.peso >= 5}
                        onClick={() => mudarPessoa(p.user_id, { peso: p.peso + 1 })}
                        aria-label={`Mais leads para ${nome}`}
                        className="grid size-11 place-items-center rounded-lg border bg-card text-base disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                  ) : null}
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <span>{recebe ? "Recebe" : "Não recebe"}</span>
                    <Switch
                      checked={recebe}
                      disabled={salvando}
                      onCheckedChange={(v) =>
                        // Quem para de receber fica pausado: volta com a mesma prioridade e contagem.
                        mudarPessoa(p.user_id, { participa: true, pausado: !v })
                      }
                      aria-label={`${nome} recebe leads`}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-muted-foreground">
            Quem já tem responsável continua com a mesma pessoa. Os leads que já estavam na campanha
            não mudam.
          </p>
        </>
      )}
    </SecaoDeDetalhe>
  );
}
