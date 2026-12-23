"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { useEtapasDoFluxo } from "@/app/app/ai/followups/[id]/_components/EtapasDoFluxo";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { buscarLeadsDoGatilho, executarPasso } from "@/hooks/automacoes/useAutomacoes";
import { usePipelines } from "@/hooks/webhooks/useWebhookSources";
import {
  mesmaSaida,
  saidasVisiveis,
  type Desenho,
  type NoDoEditor,
} from "@/lib/automation/editor-de-fluxo";
import { erroDoGatilho } from "@/lib/automation/gatilho-do-fluxo";
import type { AlvoDoGatilho } from "@/lib/automation/leads-do-gatilho";
import {
  chaveDoItem,
  doGatilho,
  entradaDo,
  limiteDoTeste,
  passoEnvia,
  passosAntes,
  semTestesDepoisDe,
  type Testes,
} from "@/lib/automation/teste-no-editor";
import { tipoDoPasso, variaveisDoPasso } from "@/lib/automation/variaveis";
import type { FlowNode } from "@/lib/followup/graph-schema";
import { camposDoFunil } from "@/lib/leads/campos-do-funil";

import { nomeDoGatilho, nomesDasSaidas } from "./aparencia";
import { JanelaDoGatilho, JanelaDoPasso } from "./JanelaDoPasso";
import { BuscarLead, PainelDeEntrada, PainelDeSaida } from "./Paineis";

type Config = Record<string, unknown>;
type MudarTestes = (fn: (t: Testes) => Testes) => void;

const comLead = (testes: Testes, gatilhoId: string, alvo: AlvoDoGatilho): Testes => ({
  ...testes,
  [gatilhoId]: [
    ...doGatilho([alvo]),
    ...(testes[gatilhoId] ?? []).filter((i) => chaveDoItem(i) !== chaveDoItem(alvo)),
  ],
});

/** O gatilho aberto: configuração no meio e, na saída, todos os leads que ele pega agora. */
export function GatilhoAberto({
  automacaoId,
  no,
  config,
  problema,
  testes,
  onTestes,
  onNome,
  onChange,
  onTrocar,
  onFechar,
}: {
  automacaoId: string;
  no: NoDoEditor;
  config: Config;
  problema: string | null;
  testes: Testes;
  onTestes: MudarTestes;
  onNome: (nome: string) => void;
  onChange: (c: Config) => void;
  onTrocar: () => void;
  onFechar: () => void;
}) {
  const [buscando, setBuscando] = useState(false);
  const [extra, setExtra] = useState({ cortado: false, aproximado: false });

  const buscar = async () => {
    setBuscando(true);
    try {
      const { alvos, ...resto } = await buscarLeadsDoGatilho(automacaoId, config);
      setExtra(resto);
      onTestes(() => ({ [no.id]: doGatilho(alvos) }));
    } catch (e) {
      showApiError(e);
    } finally {
      setBuscando(false);
    }
  };

  return (
    <JanelaDoGatilho
      config={config}
      nome={nomeDoGatilho(no.label, config)}
      problema={problema}
      incompleto={erroDoGatilho(config) !== null}
      executando={buscando}
      onNome={(n) => onNome(n || "Gatilho")}
      onExecutar={() => void buscar()}
      onChange={onChange}
      onTrocar={onTrocar}
      onFechar={onFechar}
      saida={
        <div className="space-y-3">
          <PainelDeSaida
            itens={testes[no.id] ?? null}
            gatilho
            {...extra}
            variaveisDo={() => []}
            ramoDo={() => null}
            vazio="Clique em «Buscar leads» para ver todos os leads que este gatilho pega agora. Nada é enviado nem alterado."
          />
          <BuscarLead
            automacaoId={automacaoId}
            onEscolher={(a) => onTestes((t) => comLead(t, no.id, a))}
          />
        </div>
      }
    />
  );
}

/** Um passo aberto: quem chega nele, a configuração, e o que ele entregou quando foi executado. */
export function PassoAberto({
  automacaoId,
  no,
  desenho,
  gatilho,
  titulos,
  problema,
  deFollowup,
  testes,
  onTestes,
  onNome,
  onChange,
  onExcluir,
  onFechar,
}: {
  automacaoId: string;
  no: NoDoEditor;
  desenho: Desenho;
  gatilho: Config;
  titulos: ReadonlyMap<string, { titulo: string }>;
  problema: string | null;
  deFollowup: boolean;
  testes: Testes;
  onTestes: MudarTestes;
  onNome: (nome: string) => void;
  onChange: (c: Config) => void;
  onExcluir: () => void;
  onFechar: () => void;
}) {
  const { nomes } = useEtapasDoFluxo();
  const funis = usePipelines();
  const [ocupado, setOcupado] = useState<"leads" | "passo" | null>(null);
  /** O que a pessoa marcou ou desmarcou; o resto segue o padrão do passo. */
  const [marcas, setMarcas] = useState<Readonly<Record<string, boolean>>>({});

  const rotulos = useMemo(
    () =>
      Object.fromEntries(
        (funis.data?.data ?? []).flatMap((p) =>
          camposDoFunil(p.settings).map((c) => [c.key, c.label]),
        ),
      ),
    [funis.data],
  );
  const { itens, pulados } = useMemo(
    () => entradaDo(desenho, testes, no.id),
    [desenho, testes, no.id],
  );
  const gatilhoId = desenho.nos.find((n) => n.type === "trigger")!.id;
  const tituloDe = (id: string) => titulos.get(id)?.titulo ?? "Passo";
  const antes = passosAntes(desenho, no.id)
    .map((id) => desenho.nos.find((n) => n.id === id)!)
    .filter((n) => n.type !== "trigger");

  // Passo que fala com o cliente começa só com o primeiro lead marcado: ninguém dispara para a lista sem querer.
  const envia = passoEnvia(no);
  const limite = limiteDoTeste(no);
  const padrao = envia ? 1 : limite;
  const desmarcados = new Set(
    itens.flatMap((x, i) => {
      const chave = chaveDoItem(x);
      return (marcas[chave] ?? i < padrao) ? [] : [chave];
    }),
  );
  const escolhidos = itens.filter((i) => !desmarcados.has(chaveDoItem(i)));

  const buscarLeads = async () => {
    setOcupado("leads");
    try {
      const { alvos } = await buscarLeadsDoGatilho(automacaoId, gatilho);
      onTestes(() => ({ [gatilhoId]: doGatilho(alvos) }));
      if (alvos.length === 0) {
        toast("O gatilho não pega nenhum lead agora.", {
          description: "Confira as condições dele, ou busque um lead pelo nome.",
        });
      }
    } catch (e) {
      showApiError(e);
    } finally {
      setOcupado(null);
    }
  };

  const executar = async () => {
    if (escolhidos.length === 0) return;
    if (escolhidos.length > limite) {
      toast.error(`Neste passo, escolha até ${limite} leads por vez.`);
      return;
    }
    const n = escolhidos.length;
    if (
      envia &&
      !window.confirm(`Enviar a mensagem de verdade para ${n} ${n === 1 ? "lead" : "leads"} agora?`)
    ) {
      return;
    }
    setOcupado("passo");
    try {
      const testados = await executarPasso(automacaoId, no, escolhidos);
      const passos = new Map(escolhidos.map((i) => [chaveDoItem(i), i.passos]));
      onTestes((t) => ({
        ...semTestesDepoisDe(desenho, t, no.id),
        [no.id]: testados.map((i) => ({ ...i, passos: passos.get(chaveDoItem(i)) ?? {} })),
      }));
    } catch (e) {
      showApiError(e);
    } finally {
      setOcupado(null);
    }
  };

  const saidas = saidasVisiveis(no as unknown as FlowNode);
  const nomesDeSaida = nomesDasSaidas(no, nomes);

  return (
    <JanelaDoPasso
      no={no}
      problema={problema}
      deFollowup={deFollowup}
      ramosLigados={saidas
        .filter((s) =>
          desenho.setas.some((e) => mesmaSaida({ origem: no.id, condition: s.condition }, e)),
        )
        .map((s) => s.id)}
      executando={ocupado === "passo"}
      semEntrada={escolhidos.length === 0}
      onExecutar={() => void executar()}
      onNome={onNome}
      onChange={onChange}
      onExcluir={onExcluir}
      onFechar={onFechar}
      entrada={
        <div className="space-y-3">
          <PainelDeEntrada
            itens={itens}
            anteriores={antes.map((n) => ({
              id: n.id,
              tipo: tipoDoPasso(n),
              titulo: tituloDe(n.id),
              executado: testes[n.id] !== undefined,
            }))}
            pulados={pulados.map(tituloDe)}
            rotulos={rotulos}
            desmarcados={desmarcados}
            onMarcar={(chave, sim) => setMarcas((m) => ({ ...m, [chave]: sim }))}
            buscando={ocupado === "leads"}
            onBuscarLeads={() => void buscarLeads()}
          />
          {antes.every((n) => !testes[n.id]) && (
            <BuscarLead
              automacaoId={automacaoId}
              onEscolher={(a) => {
                onTestes((t) => comLead(t, gatilhoId, a));
                setMarcas((m) => ({ ...m, [chaveDoItem(a)]: true }));
              }}
            />
          )}
        </div>
      }
      saida={
        <PainelDeSaida
          itens={testes[no.id] ?? null}
          gatilho={false}
          variaveisDo={(i) => variaveisDoPasso({ id: no.id, tipo: tipoDoPasso(no) }, i.saida)}
          ramoDo={(i) => {
            const ramo = i.ramo;
            if (!ramo) return null;
            const qual = saidas.findIndex((s) =>
              mesmaSaida(
                { origem: no.id, condition: ramo },
                { source: no.id, condition: s.condition },
              ),
            );
            return nomesDeSaida[qual] ?? null;
          }}
          vazio={
            itens.length === 0
              ? "Busque os leads na Entrada e clique em «Executar passo» para ver o resultado aqui."
              : "Clique em «Executar passo» para ver o resultado aqui. É de verdade: o passo acontece para os leads escolhidos na Entrada."
          }
        />
      }
    />
  );
}
