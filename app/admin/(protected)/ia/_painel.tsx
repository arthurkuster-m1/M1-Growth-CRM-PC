"use client";

import { useState } from "react";

import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { Button } from "@/components/ui/button";
import {
  PROVEDORES_DA_AGENCIA,
  resumoDosClientes,
  rotuloDoProvedor,
  situacaoDoCliente,
  type ChaveDaAgencia,
  type ClienteComChave,
  type ProvedorDaAgencia,
} from "@/lib/ia-da-agencia/tipos";
import { CampoDeMoeda } from "@/components/ui/CampoDeMoeda";
import { centavosDaMoeda } from "@/lib/moeda-digitada";

interface Props {
  chavesIniciais: ChaveDaAgencia[];
  clientesIniciais: ClienteComChave[];
}

const campo = "w-full rounded-lg border border-border bg-background px-3 py-2 text-sm";

async function chamar(url: string, metodo: string, corpo?: unknown): Promise<string | null> {
  const r = await fetch(url, {
    method: metodo,
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  if (r.ok) return null;
  const j = (await r.json().catch(() => null)) as { error?: { message?: string } } | null;
  return j?.error?.message ?? "Não deu certo. Tente de novo.";
}

export function PainelDaIaDaAgencia({ chavesIniciais, clientesIniciais }: Props) {
  const [chaves, setChaves] = useState(chavesIniciais);
  const [clientes, setClientes] = useState(clientesIniciais);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [provider, setProvider] = useState<ProvedorDaAgencia>("anthropic");
  const [label, setLabel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [teto, setTeto] = useState("");
  const [modelo, setModelo] = useState("");

  async function recarregar() {
    const r = await fetch("/api/v1/admin/ia-chaves");
    if (!r.ok) return;
    const j = (await r.json()) as {
      data: { chaves: ChaveDaAgencia[]; clientes: ClienteComChave[] };
    };
    setChaves(j.data.chaves);
    setClientes(j.data.clientes);
  }

  async function rodar(f: () => Promise<string | null>) {
    setOcupado(true);
    setErro(null);
    const e = await f();
    if (e) setErro(e);
    else await recarregar();
    setOcupado(false);
    return e;
  }

  async function cadastrar() {
    const tetoCents = centavosDaMoeda(teto);
    if (tetoCents !== null && !(tetoCents >= 0))
      return setErro("O teto precisa ser um valor em reais.");
    const e = await rodar(() =>
      chamar("/api/v1/admin/ia-chaves", "POST", {
        provider,
        label,
        apiKey,
        tetoMensalCents: tetoCents,
      }),
    );
    if (!e) {
      setApiKey("");
      setLabel("");
      setTeto("");
      setModelo("");
    }
  }

  const resumo = resumoDosClientes(clientes, chaves);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">IA da agência</h1>
        <p className="mt-1 text-sm text-text-muted">
          As chaves de IA da agência. Cada cliente usa uma delas nos estudos que a IA preenche
          (sempre como rascunho) e no treino de vendas com o cliente simulado. A chave fica guardada
          com criptografia e nunca aparece de novo.
        </p>
      </div>

      {erro ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm"
        >
          {erro}
        </p>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Chaves</h2>
        {chaves.length === 0 ? (
          <p className="text-sm text-text-muted">
            Nenhuma chave ainda. Cadastre a primeira abaixo.
          </p>
        ) : (
          <ul className="space-y-2">
            {chaves.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{c.label}</p>
                  <p className="text-xs text-text-muted">
                    {rotuloDoProvedor(c.provider)}
                    {c.modelo ? ` · modelo ${c.modelo}` : " · modelo padrão"} · termina em{" "}
                    {c.ultimos4} · {c.clientes} {c.clientes === 1 ? "cliente" : "clientes"}
                    {c.tetoMensalCents !== null
                      ? ` · teto R$ ${(c.tetoMensalCents / 100).toFixed(2).replace(".", ",")}/mês`
                      : ""}
                  </p>
                </div>
                <span className={c.ativa ? "text-xs text-emerald-600" : "text-xs text-text-muted"}>
                  {c.ativa ? "Ativa" : "Desligada"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={ocupado}
                  onClick={() =>
                    rodar(() =>
                      chamar(`/api/v1/admin/ia-chaves/${c.id}`, "PATCH", { ativa: !c.ativa }),
                    )
                  }
                >
                  {c.ativa ? "Desligar" : "Ligar"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={ocupado}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Apagar a chave "${c.label}"? Os clientes que a usam ficam sem chave.`,
                      )
                    ) {
                      void rodar(() => chamar(`/api/v1/admin/ia-chaves/${c.id}`, "DELETE"));
                    }
                  }}
                >
                  Apagar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-lg font-semibold">Cadastrar chave</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>Provedor</span>
            <SelectDoApp
              className={campo}
              value={provider}
              onChange={(e) => setProvider(e.target.value as ProvedorDaAgencia)}
            >
              {PROVEDORES_DA_AGENCIA.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.rotulo}
                </option>
              ))}
            </SelectDoApp>
          </label>
          <label className="space-y-1 text-sm">
            <span>Nome (para você reconhecer)</span>
            <input
              className={campo}
              value={label}
              maxLength={60}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span>Chave</span>
            <input
              className={campo}
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>Modelo (opcional; vazio usa o padrão do provedor)</span>
            <input
              className={campo}
              value={modelo}
              maxLength={100}
              onChange={(e) => setModelo(e.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm">
            <span>Teto por mês, em R$ (opcional)</span>
            <CampoDeMoeda className={campo} valor={teto} aoMudar={setTeto} />
          </label>
        </div>
        <Button
          type="button"
          disabled={ocupado || label.trim() === "" || apiKey.trim().length < 20}
          onClick={cadastrar}
        >
          Testar e guardar
        </Button>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Qual cliente usa qual chave</h2>
        <p className="text-sm text-text-muted">
          {resumo.ok} prontos · {resumo.sem_chave} sem chave · {resumo.chave_inativa} com chave
          desligada
        </p>
        <ul className="space-y-2">
          {clientes.map((cl) => {
            const s = situacaoDoCliente(cl, chaves);
            return (
              <li
                key={cl.organizationId}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3"
              >
                <span className="min-w-0 flex-1 text-sm font-medium">{cl.nome}</span>
                {s === "chave_inativa" ? (
                  <span className="text-xs text-amber-600">chave desligada</span>
                ) : null}
                <SelectDoApp
                  aria-label={`Chave de ${cl.nome}`}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
                  value={cl.chaveId ?? ""}
                  disabled={ocupado}
                  onChange={(e) =>
                    rodar(() =>
                      chamar("/api/v1/admin/ia-chaves/atribuicoes", "PUT", {
                        organizationId: cl.organizationId,
                        chaveId: e.target.value === "" ? null : e.target.value,
                      }),
                    )
                  }
                >
                  <option value="">Sem chave</option>
                  {chaves.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                      {c.ativa ? "" : " (desligada)"}
                    </option>
                  ))}
                </SelectDoApp>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
