"use client";

import { useEffect, useMemo, useState } from "react";
import { CaretDown, CaretRight, Plus, Trash } from "@/lib/ui/icons";
import { Button, Card, Input, Skeleton, ValorInput, brl } from "@/components/financas/kit";
import {
  atualizarLinhaPlano,
  criarLinhaPlano,
  excluirLinhaPlano,
  listarPlanoRenda,
} from "@/lib/financas/dados";
import { calcularPlano, type LinhaPlano } from "@/lib/financas/planoRenda";

/** Planejamento de Renda (recolhido por padrão): quanto já está garantido, quanto falta para a meta mensal e quantos clientes novos fecham a conta. */
export function PlanejamentoRenda({ meta }: { meta: number }) {
  const [aberto, setAberto] = useState(false);
  const [linhas, setLinhas] = useState<LinhaPlano[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    if (!aberto || linhas) return;
    let vivo = true;
    listarPlanoRenda().then(
      (l) => vivo && setLinhas(l),
      (e: Error) => vivo && setErro(e.message),
    );
    return () => {
      vivo = false;
    };
  }, [aberto, linhas]);
  const r = useMemo(() => (linhas ? calcularPlano(linhas, meta) : null), [linhas, meta]);
  const falha = (e: unknown) =>
    setErro(e instanceof Error ? e.message : "Não foi possível salvar.");
  const mudar = (id: string, d: Partial<LinhaPlano>) =>
    setLinhas((ls) => ls && ls.map((l) => (l.id === id ? { ...l, ...d } : l)));
  const salvar = (id: string, d: Partial<Omit<LinhaPlano, "id">>) => {
    setErro(null);
    atualizarLinhaPlano(id, d).catch(falha);
  };
  const nova = () => {
    if (!linhas) return;
    setErro(null);
    criarLinhaPlano({
      nome: "Novo cliente",
      valor_cents: 0,
      status: "adicionar",
      ordem: linhas.length ? Math.max(...linhas.map((l) => l.ordem)) + 1 : 0,
    }).then((l) => setLinhas((ls) => [...(ls ?? []), l]), falha);
  };
  const remover = (id: string) => {
    setErro(null);
    excluirLinhaPlano(id).then(() => setLinhas((ls) => ls && ls.filter((l) => l.id !== id)), falha);
  };
  const Seta = aberto ? CaretDown : CaretRight;
  return (
    <Card className="fi-stack" data-testid="planejamento-renda">
      <button
        type="button"
        className="plano__toggle"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
      >
        <h2 className="t-h3">
          <Seta size={16} weight="bold" aria-hidden /> Planejamento de renda
        </h2>
        <span className="t-body-sm t-muted">
          Meta mensal: <b className="t-money">{brl(meta)}</b>
        </span>
      </button>
      {aberto &&
        (erro && !linhas ? (
          <p className="fi-error-text" role="alert">
            {erro}
          </p>
        ) : !linhas || !r ? (
          <Skeleton h={120} />
        ) : (
          <>
            {erro && (
              <p className="fi-error-text" role="alert">
                {erro}
              </p>
            )}
            <p className="t-body-sm t-muted">
              A meta vem das metas de entrada em Configurações › Categorias. <b>Manter</b> = renda
              que já existe; <b>Adicionar</b> = cliente novo ainda a fechar.
            </p>
            <div className="mes-tab__rolagem">
              <table className="mes-tab plano" style={{ minWidth: 0 }} data-testid="tabela-plano">
                <thead>
                  <tr>
                    <th>Renda</th>
                    <th className="mes-tab__v">Valor</th>
                    <th>Situação</th>
                    <th aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {linhas.length === 0 && (
                    <tr>
                      <td colSpan={4} className="t-muted">
                        Nenhuma linha ainda. Adicione sua renda provável.
                      </td>
                    </tr>
                  )}
                  {linhas.map((l) => (
                    <tr key={l.id}>
                      <td>
                        <Input
                          value={l.nome}
                          aria-label="Nome da renda"
                          onChange={(e) => mudar(l.id, { nome: e.target.value })}
                          onBlur={() =>
                            l.nome.trim() ? salvar(l.id, { nome: l.nome.trim() }) : undefined
                          }
                        />
                      </td>
                      <td className="mes-tab__v">
                        <ValorInput
                          value={l.valor_cents}
                          aria-label={`Valor de ${l.nome}`}
                          onChange={(c) => mudar(l.id, { valor_cents: c })}
                          onBlur={() => salvar(l.id, { valor_cents: l.valor_cents })}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`plano__sit plano__sit--${l.status}`}
                          aria-label={`Situação de ${l.nome}: ${l.status}. Clique para trocar.`}
                          onClick={() => {
                            const status = l.status === "manter" ? "adicionar" : "manter";
                            mudar(l.id, { status });
                            salvar(l.id, { status });
                          }}
                        >
                          {l.status === "manter" ? "MANTER" : "ADICIONAR"}
                        </button>
                      </td>
                      <td>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Trash size={16} />}
                          aria-label={`Excluir ${l.nome}`}
                          onClick={() => remover(l.id)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th>Total</th>
                    <th className="mes-tab__v t-money" data-testid="plano-total">
                      {brl(r.total)}
                    </th>
                    <th colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="fi-row fi-row--between fi-row--wrap">
              <Button size="sm" variant="secondary" icon={<Plus size={16} />} onClick={nova}>
                Adicionar linha
              </Button>
              <p className="plano__res" data-testid="plano-resultado">
                {r.clientes === 0 ? (
                  <>
                    Meta batida só com o que já existe. <b>Sobra {brl(r.garantido - meta)}</b>.
                  </>
                ) : r.clientes === null ? (
                  <>
                    Faltam <b className="t-money">{brl(r.falta)}</b> para a meta. Adicione uma linha
                    “Adicionar” com o valor de um cliente novo para calcular.
                  </>
                ) : (
                  <>
                    Resultado em clientes:{" "}
                    <b>
                      {r.clientes} {r.clientes === 1 ? "cliente" : "clientes"} de {brl(r.ticket)}
                    </b>{" "}
                    <span className="t-muted">
                      (faltam {brl(r.falta)} sobre {brl(r.garantido)} garantidos)
                    </span>
                  </>
                )}
              </p>
            </div>
          </>
        ))}
    </Card>
  );
}
