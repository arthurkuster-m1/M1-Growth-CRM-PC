"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, PiggyBank } from "@/lib/ui/icons";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  MultiSelect,
  Select,
  Sheet,
  Switch,
  ValorInput,
  brl,
  useToast,
} from "@/components/financas/kit";
import {
  excluirReserva,
  listarReservas,
  salvarReserva,
  sincronizarReservas,
  useFinancas,
  type Reserva,
} from "@/lib/financas/dados";
import { OpcoesContas } from "./comuns";

/**
 * Configurações › Reservas: um previsto de gasto por mês (VA, For Vi…) que se consome sozinho. Cada gasto real que casa com a categoria
 * e/ou a conta da reserva abate o que ainda está previsto. Não gasta o orçamento de categoria; vale só até o fim do mês.
 */
export function ReservasAba() {
  const { conta, categoria } = useFinancas();
  const [lista, setLista] = useState<Reserva[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<Reserva | "nova" | null>(null);
  const carregar = useCallback(() => {
    listarReservas().then(
      (l) => {
        setLista(l);
        setErro(null);
      },
      (e: Error) => setErro(e.message),
    );
  }, []);
  useEffect(() => {
    carregar();
  }, [carregar]);
  const nova = (
    <Button
      size="sm"
      icon={<Plus size={16} weight="bold" />}
      onClick={() => setEditando("nova")}
      data-testid="reserva-nova"
    >
      Nova reserva
    </Button>
  );
  return (
    <>
      <p className="t-body-sm t-muted">
        Uma reserva deixa o gasto do mês já previsto e vai diminuindo conforme você gasta de
        verdade. Fim do mês, o que sobrou some.
      </p>
      {erro ? (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      ) : lista === null ? (
        <p className="t-body t-muted">Carregando…</p>
      ) : lista.length === 0 ? (
        <Card>
          <EmptyState icon={<PiggyBank size={30} />} title="Nenhuma reserva ainda" action={nova}>
            Ex.: VA de R$ 1.200 por mês (conta VA) ou For Vi de R$ 1.500 (categoria For Vi).
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="fi-row fi-row--between fi-barra">
            <span className="t-body-sm t-muted">
              {lista.length} {lista.length === 1 ? "reserva" : "reservas"}
            </span>
            {nova}
          </div>
          <ul className="rh-lista" data-testid="reservas-lista">
            {lista.map((r) => (
              <li key={r.id} className="rh-linha" style={{ opacity: r.ativa ? 1 : 0.6 }}>
                <button
                  type="button"
                  className="fi-row fi-row--between"
                  style={{
                    width: "100%",
                    textAlign: "left",
                    background: "none",
                    border: 0,
                    padding: 0,
                    color: "inherit",
                    cursor: "pointer",
                  }}
                  onClick={() => setEditando(r)}
                >
                  <span className="fi-stack" style={{ gap: 0 }}>
                    <b>
                      {r.nome}
                      {!r.ativa && " (pausada)"}
                    </b>
                    <span className="t-caption t-muted">
                      {[
                        r.category_id
                          ? `previsto em ${categoria(r.category_id)?.nome ?? "?"}`
                          : null,
                        r.account_id ? `conta ${conta(r.account_id)?.nome ?? "?"}` : null,
                        r.categorias_abatem.length
                          ? `abatem: ${r.categorias_abatem.map((id) => categoria(id)?.nome ?? "?").join(", ")}`
                          : "abate qualquer categoria",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="t-money">
                    {brl(r.valor_cents)}
                    <small className="t-caption t-muted">/mês</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Sheet
        open={!!editando}
        onClose={() => setEditando(null)}
        title={editando === "nova" ? "Nova reserva" : "Editar reserva"}
      >
        {editando && (
          <FormReserva
            key={editando === "nova" ? "nova" : editando.id}
            reserva={editando === "nova" ? null : editando}
            onClose={() => setEditando(null)}
            onSalvo={carregar}
          />
        )}
      </Sheet>
    </>
  );
}

function FormReserva({
  reserva,
  onClose,
  onSalvo,
}: {
  reserva: Reserva | null;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const { contas, categorias } = useFinancas();
  const toast = useToast();
  const [nome, setNome] = useState(reserva?.nome ?? "");
  const [valor, setValor] = useState(reserva?.valor_cents ?? 0);
  const [catId, setCatId] = useState(reserva?.category_id ?? "");
  const [contaId, setContaId] = useState(reserva?.account_id ?? "");
  const [abatem, setAbatem] = useState<string[]>(reserva?.categorias_abatem ?? []);
  const [ativa, setAtiva] = useState(reserva?.ativa ?? true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);
  const cats = useMemo(
    () => categorias.filter((c) => c.tipo === "saida" && c.ativa && c.grupo !== "Sistema"),
    [categorias],
  );
  const contasUteis = useMemo(() => contas.filter((c) => c.ativa && c.tipo !== "bem"), [contas]);

  async function salvar() {
    if (!nome.trim()) return setErro("Dê um nome (ex.: VA).");
    if (valor <= 0) return setErro("Informe o valor do mês.");
    if (!catId) return setErro("Escolha a categoria do previsto (ex.: Mercado).");
    if (!contaId && abatem.length === 0)
      return setErro("Escolha a conta ou as categorias que abatem.");
    setOcupado(true);
    setErro(null);
    try {
      await salvarReserva(reserva?.id ?? null, {
        nome: nome.trim(),
        valor_cents: valor,
        category_id: catId || null,
        categorias_abatem: abatem,
        account_id: contaId || null,
        ativa,
      });
      toast(reserva ? "Reserva atualizada" : "Reserva criada");
      onSalvo();
      onClose();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }
  async function apagar() {
    if (!reserva) return;
    setOcupado(true);
    try {
      await excluirReserva(reserva.id);
      await sincronizarReservas().catch(() => undefined);
      toast("Reserva removida");
      onSalvo();
      onClose();
    } catch (e) {
      setErro((e as Error).message);
      setOcupado(false);
    }
  }
  return (
    <div className="fi-stack" data-testid="form-reserva">
      <Field label="Nome">
        <Input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: VA"
          maxLength={60}
        />
      </Field>
      <Field label="Valor por mês">
        <ValorInput value={valor} onChange={setValor} />
      </Field>
      <Field
        label="Categoria do previsto"
        hint="Onde o previsto aparece no mês (ex.: Mercado). Na tabela ele vem com “· reserva” na anotação."
      >
        <Select
          value={catId}
          onChange={(e) => {
            setCatId(e.target.value);
          }}
          data-testid="reserva-categoria"
        >
          <option value="">Escolha a categoria</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Conta" hint="Opcional. Só gastos dessa conta abatem (ex.: VA).">
        <Select value={contaId} onChange={(e) => setContaId(e.target.value)}>
          <option value="">Qualquer conta</option>
          <OpcoesContas contas={contasUteis} />
        </Select>
      </Field>
      <Field
        label="Categorias que abatem"
        hint={
          abatem.length
            ? "Só gastos dessas categorias abatem a reserva."
            : "Nenhuma marcada: qualquer categoria abate (dentro da conta escolhida)."
        }
      >
        <MultiSelect
          aria-label="Categorias que abatem"
          caixas
          mostrarTodos
          todas="Qualquer categoria"
          values={abatem}
          onChange={setAbatem}
          grupos={[
            {
              label: "Categorias de saída",
              opcoes: cats.map((c) => ({ value: c.id, label: c.nome })),
            },
          ]}
        />
      </Field>
      <div className="fi-row fi-row--between">
        <span className="fi-label">Ativa</span>
        <Switch checked={ativa} onChange={setAtiva} label="Ativa" />
      </div>
      <p className="t-caption t-muted">
        A reserva cria o previsto do mês atual e do seguinte e o atualiza a cada gasto. Pausar ou
        remover tira o previsto. Para pular só um mês, cancele o lançamento previsto dela.
      </p>
      {erro && (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      )}
      <Button size="lg" block loading={ocupado} onClick={() => void salvar()}>
        Salvar
      </Button>
      {reserva && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => (apagando ? void apagar() : setApagando(true))}
        >
          {apagando ? "Toque de novo para remover" : "Remover reserva"}
        </Button>
      )}
    </div>
  );
}
