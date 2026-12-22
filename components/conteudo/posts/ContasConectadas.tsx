"use client";

import { useState } from "react";
import { toast } from "sonner";

import { BOTAO, BOTAO_PRINCIPAL, CAMPO, CARTAO, IconeDoCanal } from "@/components/conteudo/Pecas";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { useContas } from "@/hooks/conteudo/usePosts";
import type { ContaDaRede, MotivoDaFalha, RedeAutomatica } from "@/lib/redes-sociais/tipos";
import { cn } from "@/lib/utils";

const REDES: ReadonlyArray<{ id: RedeAutomatica; rotulo: string }> = [
  { id: "instagram", rotulo: "Instagram" },
  { id: "youtube", rotulo: "YouTube" },
];

const O_QUE_HOUVE: Record<MotivoDaFalha, string> = {
  chave: "A chave venceu ou foi cancelada. Conecte de novo com uma chave nova.",
  permissao:
    "A chave não tem permissão para ler as estatísticas. Gere outra com as permissões pedidas.",
  limite: "A rede pediu para esperar. A próxima leitura, daqui a uma hora, continua sozinha.",
  rede: "A rede não respondeu na última leitura. O CRM tenta de novo em uma hora.",
};
const QUANDO = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** CONTAS CONECTADAS: de onde os posts e os números chegam sozinhos. */
export function ContasConectadas() {
  const { contas, carregando, erro, tentarDeNovo, conectar, desconectar } = useContas();
  const { confirmar, dialogo } = useConfirmar();
  const [abrindo, setAbrindo] = useState<RedeAutomatica | null>(null);

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div>
        <h2 className="text-base font-semibold">Contas conectadas</h2>
        <p className="text-sm text-muted-foreground">
          Os posts e os números destas contas chegam sozinhos, de hora em hora. O CRM só lê: não
          publica nem apaga nada nelas.
        </p>
      </div>
      {carregando ? (
        <div className="h-16 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      ) : erro ? (
        <div role="alert" className="grid justify-items-start gap-2 text-sm text-error-fg">
          <p>{erro.message}</p>
          <button type="button" onClick={tentarDeNovo} className={cn(BOTAO, "text-foreground")}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <>
          {contas.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"
            >
              <div className="grid min-w-0 flex-1 basis-52 gap-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  <IconeDoCanal canal={c.rede} tamanho={18} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{c.nome}</span>
                </p>
                <p className={cn("text-sm", c.erro ? "text-warning-fg" : "text-muted-foreground")}>
                  {c.erro
                    ? O_QUE_HOUVE[c.erro]
                    : c.ultima_leitura
                      ? `Última leitura: ${QUANDO.format(new Date(c.ultima_leitura))}`
                      : "Ainda não foi lida"}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const certeza = await confirmar(
                    `Desconectar ${c.nome}? A chave é apagada. Os posts e os números já lidos ficam, só param de se atualizar.`,
                    "Desconectar",
                  );
                  if (certeza && (await desconectar(c.id))) toast.success("Conta desconectada.");
                }}
                className={BOTAO}
              >
                Desconectar
              </button>
            </div>
          ))}
          {abrindo ? (
            <Conectar
              key={abrindo}
              rede={abrindo}
              conectar={conectar}
              aoFechar={() => setAbrindo(null)}
            />
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
              {REDES.map((r) => (
                <button key={r.id} type="button" onClick={() => setAbrindo(r.id)} className={BOTAO}>
                  <IconeDoCanal canal={r.id} tamanho={18} />
                  Conectar {r.rotulo}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {dialogo}
    </section>
  );
}

function Conectar({
  rede,
  conectar,
  aoFechar,
}: {
  rede: RedeAutomatica;
  conectar: ReturnType<typeof useContas>["conectar"];
  aoFechar: () => void;
}) {
  const [segredo, setSegredo] = useState("");
  const [busca, setBusca] = useState("");
  const [contas, setContas] = useState<ContaDaRede[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const insta = rede === "instagram";
  const pronto = segredo.trim().length >= 10 && (insta || busca.trim().length > 1);

  async function pedir(conta_id?: string) {
    setOcupado(true);
    const r = await conectar({ rede, segredo: segredo.trim(), busca: busca.trim(), conta_id });
    setOcupado(false);
    if (!r) return;
    if (!r.conectada) {
      setContas(r.contas);
      return;
    }
    if (r.conectada.erro)
      toast.warning(`Conectada, com um aviso. ${O_QUE_HOUVE[r.conectada.erro]}`);
    else toast.success("Conectada. Os posts já estão em Posts.");
    aoFechar();
  }

  return (
    <form
      className="grid grid-cols-1 gap-4 rounded-xl border p-3 sm:p-4"
      onSubmit={(e) => {
        e.preventDefault();
        void pedir();
      }}
    >
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <IconeDoCanal canal={rede} tamanho={20} />
        Conectar {insta ? "Instagram" : "YouTube"}
      </h3>
      {contas ? (
        <>
          <p className="text-sm text-muted-foreground">
            {insta
              ? "Esta chave alcança estas contas. Escolha a desta empresa."
              : "É este o canal da empresa?"}
          </p>
          <ul className="grid gap-2">
            {contas.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => void pedir(c.id)}
                  className={cn(BOTAO, "w-full justify-between")}
                >
                  <span className="min-w-0 [overflow-wrap:anywhere]">{c.nome}</span>
                  <span className="text-primary">{ocupado ? "Lendo os posts…" : "Conectar"}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setContas(null)}
            className={cn(BOTAO, "sm:justify-self-start")}
          >
            Voltar
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {insta
              ? "Cole o token da Meta do usuário do sistema. Permissões: instagram_basic, instagram_manage_insights, instagram_manage_comments, pages_show_list, pages_read_engagement e business_management. A conta precisa ser profissional e estar ligada a uma página do Facebook."
              : "Cole uma chave de API do Google Cloud com a YouTube Data API v3 ligada. O YouTube informa visualizações, curtidas e comentários; o alcance não é público."}
          </p>
          <label className="grid gap-1.5 text-sm font-medium">
            {insta ? "Token da Meta" : "Chave de API"}
            <input
              type="password"
              value={segredo}
              maxLength={2000}
              autoComplete="off"
              onChange={(e) => setSegredo(e.target.value)}
              className={CAMPO}
            />
          </label>
          {insta ? null : (
            <label className="grid gap-1.5 text-sm font-medium">
              Canal
              <input
                value={busca}
                maxLength={300}
                placeholder="@canal ou o link do canal"
                onChange={(e) => setBusca(e.target.value)}
                className={CAMPO}
              />
            </label>
          )}
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <button type="submit" disabled={!pronto || ocupado} className={BOTAO_PRINCIPAL}>
              {ocupado ? "Procurando…" : insta ? "Procurar as contas" : "Procurar o canal"}
            </button>
            <button type="button" disabled={ocupado} onClick={aoFechar} className={BOTAO}>
              Cancelar
            </button>
          </div>
        </>
      )}
    </form>
  );
}
