"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowsClockwise, CaretDown, CaretUp, CaretUpDown, Plus } from "@/lib/ui/icons";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  MonthField,
  Segmented,
  Select,
  Sheet,
  Switch,
  ValorInput,
  brl,
  useToast,
} from "@/components/financas/kit";
import {
  excluirRecorrente,
  gerarRecorrentes,
  listarRecorrentes,
  salvarRecorrente,
  useFinancas,
  type DadosRecorrente,
} from "@/lib/financas/dados";
import { mesAtual, nomeDoMes } from "@/lib/financas/formato";
import type { Recorrente } from "@/lib/financas/recorrentes";
import { OpcoesContas } from "./comuns";
import { BarraFlutuante } from "./BarraFlutuante";
import { emLotes } from "./EditarEmMassa";
import { filtrar, ordenar, totalizar, type Filtros } from "@/lib/financas/recorrentesVista";

/** Configurações › Recorrentes: contas que se repetem todo mês (Água, Luz…). Configura uma vez; o app já cria os próximos 12 meses como previstos. */
export function RecorrentesAba() {
  const { conta, categoria, recarregar } = useFinancas();
  const [lista, setLista] = useState<Recorrente[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [editando, setEditando] = useState<Recorrente | "nova" | null>(null);
  const carregar = useCallback(() => {
    listarRecorrentes().then(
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
  const depoisDeSalvar = async () => {
    try {
      if ((await gerarRecorrentes()) > 0) recarregar();
    } catch {
      /* aparece na próxima abertura */
    }
    carregar();
  };
  return (
    <>
      {erro ? (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      ) : lista === null ? (
        <p className="t-body t-muted">Carregando…</p>
      ) : lista.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ArrowsClockwise size={30} />}
            title="Nenhum recorrente ainda"
            action={
              <Button
                size="sm"
                icon={<Plus size={16} weight="bold" />}
                onClick={() => setEditando("nova")}
                data-testid="recorrente-novo"
              >
                Nova
              </Button>
            }
          >
            Cadastre a Conta de Água, a de Luz e o que se repete todo mês.
          </EmptyState>
        </Card>
      ) : (
        <VistaRecorrentes
          lista={lista}
          onAbrir={setEditando}
          aoMudou={() => void depoisDeSalvar()}
          acaoNova={
            <Button
              size="sm"
              icon={<Plus size={16} weight="bold" />}
              onClick={() => setEditando("nova")}
              data-testid="recorrente-novo"
            >
              Nova
            </Button>
          }
        />
      )}
      <Sheet
        open={!!editando}
        onClose={() => setEditando(null)}
        title={editando === "nova" ? "Novo recorrente" : "Editar recorrente"}
      >
        {editando && (
          <FormRecorrente
            key={editando === "nova" ? "nova" : editando.id}
            rec={editando === "nova" ? null : editando}
            onClose={() => setEditando(null)}
            onSalvo={() => void depoisDeSalvar()}
          />
        )}
      </Sheet>
    </>
  );
}

const MOEDA = (c: number) => `${c < 0 ? "−" : ""}${brl(Math.abs(c))}`;
const corDaCategoria = (i: number) => `var(--chart-${(i % 10) + 1})`;
type ColRec = "dia" | "conta" | "categoria" | "valor" | "nome";

/**
 * Configurações › Recorrentes, no mesmo formato da visão do mês: um cartão de ENTRADAS e outro de DESPESAS (fixos), cada um com a tabela de colunas clicáveis
 * (1 clique ordena do menor ao maior, 2 inverte, 3 tira a ordem), seleção para somar e o total no rodapé. Clicar numa linha abre a recorrência para acertar.
 */
function VistaRecorrentes({
  lista,
  onAbrir,
  aoMudou,
  acaoNova,
}: {
  lista: Recorrente[];
  onAbrir: (r: Recorrente) => void;
  aoMudou: () => void;
  acaoNova: ReactNode;
}) {
  const { conta, categoria, contas, categorias } = useFinancas();
  const [f, setF] = useState<Filtros>({
    tipo: "todos",
    conta: "",
    categoria: "",
    pausados: true,
    dia: "",
    busca: "",
  });
  const [ordem, setOrdem] = useState<{ col: ColRec; dir: "asc" | "desc" } | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [aberto, setAberto] = useState(false);
  const [alterando, setAlterando] = useState(false);
  const rotulos = useMemo(
    () => ({
      conta: (i: string | null) => conta(i)?.nome ?? "Sem conta",
      categoria: (i: string | null) => categoria(i)?.nome ?? "Sem categoria",
    }),
    [conta, categoria],
  );
  const visiveis = useMemo(
    () => ordenar(filtrar(lista, f), ordem?.col ?? "dia", ordem?.dir === "desc", rotulos),
    [lista, f, ordem, rotulos],
  );
  const marcados = useMemo(() => lista.filter((r) => sel.has(r.id)), [lista, sel]);
  const marca = (ids: string[], on: boolean) =>
    setSel((v) => {
      const n = new Set(v);
      ids.forEach((i) => (on ? n.add(i) : n.delete(i)));
      return n;
    });
  const ativos =
    (f.conta ? 1 : 0) +
    (f.categoria ? 1 : 0) +
    (f.dia ? 1 : 0) +
    (f.busca?.trim() ? 1 : 0) +
    (!f.pausados ? 1 : 0);
  const limpar = () =>
    setF({ tipo: "todos", conta: "", categoria: "", pausados: true, dia: "", busca: "" });
  const diasUsados = useMemo(
    () => [...new Set(lista.map((r) => r.dia_do_mes))].sort((a, b) => a - b),
    [lista],
  );
  const ciclar = (col: ColRec) =>
    setOrdem((o) =>
      !o || o.col !== col ? { col, dir: "asc" } : o.dir === "asc" ? { col, dir: "desc" } : null,
    );
  const corLinha = (id: string | null) => {
    const k = categorias.findIndex((c) => c.id === id);
    return k < 0 ? corDaCategoria(0) : corDaCategoria(k);
  };
  const totalMes = useMemo(() => totalizar(lista.filter((r) => r.ativo)), [lista]);

  const cab = ({ col, texto, classe }: { col: ColRec; texto: string; classe?: string }) => {
    const ativo = ordem?.col === col ? ordem.dir : null;
    return (
      <th
        className={classe}
        aria-sort={ativo === "asc" ? "ascending" : ativo === "desc" ? "descending" : "none"}
      >
        <button
          type="button"
          className={`mes-tab__ord ${ativo ? "is-ativo" : ""}`}
          onClick={() => ciclar(col)}
        >
          {texto}
          <span className="mes-tab__seta" aria-hidden>
            {ativo === "asc" ? (
              <CaretUp size={12} weight="bold" />
            ) : ativo === "desc" ? (
              <CaretDown size={12} weight="bold" />
            ) : (
              <CaretUpDown size={12} />
            )}
          </span>
        </button>
      </th>
    );
  };
  const secao = (tipo: "entrada" | "saida", titulo: string) => {
    const itens = visiveis.filter((r) => r.tipo === tipo);
    const total = itens.filter((r) => r.ativo).reduce((a, r) => a + r.valor_cents, 0);
    const todos = itens.length > 0 && itens.every((r) => sel.has(r.id));
    return (
      <Card className="fi-stack" data-testid={`recorrentes-${tipo}`}>
        <div className="fi-row fi-row--between mes-topo">
          <h2 className="t-h3">{titulo}</h2>
          <span className="t-caption t-muted">
            {itens.length} {itens.length === 1 ? "recorrência" : "recorrências"}
          </span>
        </div>
        {itens.length === 0 ? (
          <EmptyState icon={<ArrowsClockwise size={28} />} title="Nada para mostrar">
            {lista.some((r) => r.tipo === tipo)
              ? "Nenhuma recorrência com esses filtros."
              : `Nenhuma ${tipo === "entrada" ? "entrada" : "despesa"} recorrente cadastrada.`}
          </EmptyState>
        ) : (
          <div className="mes-tab__rolagem">
            <table className="mes-tab mes-tab--lanc">
              <thead>
                <tr>
                  <th className="mes-tab__sel">
                    <input
                      type="checkbox"
                      className="ano-tab__check"
                      checked={todos}
                      onChange={(e) =>
                        marca(
                          itens.map((r) => r.id),
                          e.target.checked,
                        )
                      }
                      aria-label={`Selecionar todas as ${tipo === "entrada" ? "entradas" : "despesas"} da tabela`}
                    />
                  </th>
                  {cab({ col: "dia", texto: "Dia" })}
                  {cab({ col: "conta", texto: "Conta", classe: "mes-tab__c" })}
                  {cab({ col: "categoria", texto: "Categoria" })}
                  {cab({
                    col: "valor",
                    texto: tipo === "saida" ? "Custo" : "Valor",
                    classe: "mes-tab__v",
                  })}
                  <th className="mes-tab__s">Situação</th>
                  {cab({ col: "nome", texto: "Descrição", classe: "mes-tab__n" })}
                </tr>
              </thead>
              <tbody className="is-selecionando">
                {itens.map((r) => {
                  const nomeCat = categoria(r.category_id)?.nome ?? "Sem categoria";
                  return (
                    <tr
                      key={r.id}
                      className={sel.has(r.id) ? "is-marcado" : undefined}
                      style={r.ativo ? undefined : { opacity: 0.6 }}
                      tabIndex={0}
                      onClick={() => onAbrir(r)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") onAbrir(r);
                      }}
                      aria-label={`Editar ${r.descricao}, ${brl(r.valor_cents)}`}
                    >
                      <td className="mes-tab__sel" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          className="ano-tab__check"
                          checked={sel.has(r.id)}
                          onChange={(e) => marca([r.id], e.target.checked)}
                          aria-label={`Selecionar ${r.descricao}`}
                        />
                      </td>
                      <td className="mes-tab__d">{String(r.dia_do_mes).padStart(2, "0")}</td>
                      <td className="mes-tab__c">{conta(r.account_id)?.nome ?? "—"}</td>
                      <td>
                        <span className="mes-tag">
                          <span
                            className="mes-dot"
                            style={{ background: corLinha(r.category_id) }}
                            aria-hidden
                          />
                          {nomeCat}
                        </span>
                        <span className="mes-tab__sub t-caption t-muted">
                          {conta(r.account_id)?.nome ?? ""}
                        </span>
                      </td>
                      <td
                        className="mes-tab__v t-money"
                        style={
                          tipo === "entrada" ? { color: "var(--color-success-fg)" } : undefined
                        }
                      >
                        {tipo === "entrada" ? "+ " : ""}
                        {brl(r.valor_cents)}
                      </td>
                      <td className="mes-tab__s">
                        {r.ativo ? (
                          <Badge tone="success">ativa</Badge>
                        ) : (
                          <Badge tone="warning">pausada</Badge>
                        )}
                      </td>
                      <td className="mes-tab__n t-muted" title={r.descricao}>
                        {r.descricao}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="mes-total" data-testid={`recorrentes-total-${tipo}`}>
                  <td className="mes-tab__sel" />
                  <td className="mes-tab__d">
                    <b>Total</b>
                  </td>
                  <td className="mes-tab__c">
                    <b>
                      {itens.length} {itens.length === 1 ? "recorrência" : "recorrências"}
                    </b>
                  </td>
                  <td className="t-caption t-muted">
                    por mês, só as ativas
                    <span className="mes-tab__sub">
                      <b>
                        {itens.length} {itens.length === 1 ? "recorrência" : "recorrências"}
                      </b>
                    </span>
                  </td>
                  <td className="mes-tab__v t-money">
                    <b>{brl(total)}</b>
                  </td>
                  <td className="mes-tab__s" />
                  <td className="mes-tab__n" />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    );
  };
  return (
    <>
      <div className="rec-barra">
        <Button
          variant="secondary"
          size="sm"
          icon={aberto ? <CaretUp size={16} /> : <CaretDown size={16} />}
          onClick={() => setAberto(!aberto)}
          aria-expanded={aberto}
          data-testid="recorrentes-filtros"
        >
          Filtros{ativos > 0 ? ` (${ativos})` : ""}
        </Button>
        {ativos > 0 && (
          <Button variant="ghost" size="sm" onClick={limpar} data-testid="recorrentes-limpar">
            Limpar
          </Button>
        )}
        <span style={{ marginLeft: "auto" }}>{acaoNova}</span>
      </div>
      {aberto && (
        <Card className="fi-stack" style={{ gap: 8 }}>
          <Field label="Buscar na descrição">
            <Input
              value={f.busca ?? ""}
              onChange={(e) => setF({ ...f, busca: e.target.value })}
              placeholder="Ex.: luz"
            />
          </Field>
          <div className="fi-twocol fi-twocol--keep">
            <Field label="Conta">
              <Select value={f.conta} onChange={(e) => setF({ ...f, conta: e.target.value })}>
                <option value="">Todas</option>
                <OpcoesContas contas={contas.filter((c) => c.ativa && c.tipo !== "bem")} />
              </Select>
            </Field>
            <Field label="Categoria">
              <Select
                value={f.categoria}
                onChange={(e) => setF({ ...f, categoria: e.target.value })}
              >
                <option value="">Todas</option>
                {categorias
                  .filter((c) => c.ativa && c.grupo !== "Sistema")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Dia do mês">
              <Select value={f.dia ?? ""} onChange={(e) => setF({ ...f, dia: e.target.value })}>
                <option value="">Todos</option>
                {diasUsados.map((d) => (
                  <option key={d} value={d}>
                    Dia {d}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <label className="fi-row" style={{ gap: 8 }}>
            <input
              type="checkbox"
              checked={f.pausados}
              onChange={(e) => setF({ ...f, pausados: e.target.checked })}
            />
            <span className="t-body-sm">Mostrar pausadas</span>
          </label>
        </Card>
      )}
      {marcados.length > 0 && (
        <BarraFlutuante
          n={marcados.length}
          total={MOEDA(totalizar(marcados).saldo)}
          ancora={() =>
            (document
              .querySelector("tr.is-marcado")
              ?.closest("table")
              ?.querySelector("thead") as HTMLElement | null) ?? null
          }
          onAlterar={() => setAlterando(true)}
          onLimpar={() => setSel(new Set())}
        />
      )}
      {secao("entrada", "Entradas recorrentes")}
      {secao("saida", "Despesas recorrentes")}
      <Card className="fi-stack" style={{ gap: 6 }} data-testid="recorrentes-total">
        <div className="fi-row fi-row--between">
          <span className="t-body-sm t-muted">Entradas</span>
          <b className="t-money" style={{ color: "var(--color-success-fg)" }}>
            + {brl(totalMes.entradas)}
          </b>
        </div>
        <div className="fi-row fi-row--between">
          <span className="t-body-sm t-muted">Despesas</span>
          <b className="t-money">− {brl(totalMes.saidas)}</b>
        </div>
        <div className="fi-row fi-row--between">
          <span className="t-body" style={{ fontWeight: 700 }}>
            Resultado do mês
          </span>
          <span className="t-h3" style={{ fontFamily: "var(--font-num)" }}>
            {MOEDA(totalMes.saldo)}
            <small className="t-caption t-muted">/mês</small>
          </span>
        </div>
      </Card>
      <Sheet
        open={alterando}
        onClose={() => setAlterando(false)}
        title={`Alterar ${marcados.length} ${marcados.length === 1 ? "recorrência" : "recorrências"}`}
      >
        {alterando && (
          <AlterarSelecionadas
            itens={marcados}
            onClose={() => setAlterando(false)}
            onMudou={() => {
              setSel(new Set());
              aoMudou();
            }}
          />
        )}
      </Sheet>
    </>
  );
}

/** Muda de uma vez o que você escolher nas recorrências selecionadas (valor, categoria, conta, dia, descrição, tipo ou situação); o resto fica como está. */
function AlterarSelecionadas({
  itens,
  onClose,
  onMudou,
}: {
  itens: Recorrente[];
  onClose: () => void;
  onMudou: () => void;
}) {
  const { contas, categorias } = useFinancas();
  const toast = useToast();
  const [campos, setCampos] = useState<Set<string>>(new Set());
  const [valor, setValor] = useState(0),
    [descricao, setDescricao] = useState(""),
    [dia, setDia] = useState(""),
    [catId, setCatId] = useState(""),
    [contaId, setContaId] = useState("");
  const [tipo, setTipo] = useState<"entrada" | "saida">(itens[0]?.tipo ?? "saida"),
    [ativo, setAtivo] = useState(true);
  const [erro, setErro] = useState<string | null>(null),
    [ocupado, setOcupado] = useState(false);
  const tipoDasCategorias = campos.has("tipo")
    ? tipo
    : itens.every((r) => r.tipo === itens[0]?.tipo)
      ? (itens[0]?.tipo ?? null)
      : null;
  const cats = useMemo(
    () =>
      categorias.filter(
        (c) =>
          c.ativa && c.grupo !== "Sistema" && (!tipoDasCategorias || c.tipo === tipoDasCategorias),
      ),
    [categorias, tipoDasCategorias],
  );
  const contasUteis = useMemo(() => contas.filter((c) => c.ativa && c.tipo !== "bem"), [contas]);
  const liga = (k: string, on: boolean) =>
    setCampos((c) => {
      const n = new Set(c);
      if (on) n.add(k);
      else n.delete(k);
      return n;
    });
  async function aplicar() {
    if (campos.size === 0) return setErro("Marque o que você quer mudar.");
    const d = /^\d{1,2}$/.test(dia.trim()) ? +dia : NaN;
    if (campos.has("valor") && valor <= 0) return setErro("Informe um valor maior que zero.");
    if (campos.has("descricao") && !descricao.trim()) return setErro("Escreva a descrição.");
    if (campos.has("dia") && !(d >= 1 && d <= 31))
      return setErro("O dia precisa estar entre 1 e 31.");
    if (campos.has("categoria") && !catId) return setErro("Escolha a categoria.");
    if (campos.has("conta") && !contaId) return setErro("Escolha a conta.");
    setOcupado(true);
    setErro(null);
    const r = await emLotes(itens, (x) => {
      const dados: DadosRecorrente = {
        descricao: campos.has("descricao") ? descricao.trim() : x.descricao,
        valor_cents: campos.has("valor") ? valor : x.valor_cents,
        tipo: campos.has("tipo") ? tipo : x.tipo,
        category_id: campos.has("categoria") ? catId : x.category_id,
        account_id: campos.has("conta") ? contaId : x.account_id,
        dia_do_mes: campos.has("dia") ? d : x.dia_do_mes,
        ativo: campos.has("ativo") ? ativo : x.ativo,
        inicio_mes: x.inicio_mes,
      };
      return salvarRecorrente(x.id, dados);
    });
    setOcupado(false);
    if (r.falhas.length) {
      setErro(`${r.ok} alteradas, ${r.falhas.length} com erro: ${r.falhas[0]}`);
      if (r.ok) onMudou();
      return;
    }
    toast(`${r.ok} ${r.ok === 1 ? "recorrência alterada" : "recorrências alteradas"}`);
    onMudou();
    onClose();
  }
  return (
    <div className="fi-stack" data-testid="alterar-selecionadas-form">
      <p className="t-body-sm t-muted">
        Marque só o que quer mudar; o resto de cada recorrência continua como está.
      </p>
      <LinhaDeCampo campos={campos} liga={liga} k="valor" rotulo="Valor">
        <ValorInput value={valor} onChange={setValor} />
      </LinhaDeCampo>
      <LinhaDeCampo campos={campos} liga={liga} k="descricao" rotulo="Descrição">
        <Input value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={80} />
      </LinhaDeCampo>
      <LinhaDeCampo campos={campos} liga={liga} k="tipo" rotulo="Entrada ou saída">
        <Segmented
          block
          value={tipo}
          onChange={(t) => {
            setTipo(t);
            setCatId("");
          }}
          options={[
            { value: "saida", label: "Saída" },
            { value: "entrada", label: "Entrada" },
          ]}
        />
      </LinhaDeCampo>
      <LinhaDeCampo campos={campos} liga={liga} k="categoria" rotulo="Categoria">
        <Select value={catId} onChange={(e) => setCatId(e.target.value)}>
          <option value="">Escolher…</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
      </LinhaDeCampo>
      <LinhaDeCampo campos={campos} liga={liga} k="conta" rotulo="Conta">
        <Select value={contaId} onChange={(e) => setContaId(e.target.value)}>
          <option value="">Escolher…</option>
          <OpcoesContas contas={contasUteis} />
        </Select>
      </LinhaDeCampo>
      <LinhaDeCampo campos={campos} liga={liga} k="dia" rotulo="Todo dia">
        <Input
          inputMode="numeric"
          value={dia}
          onChange={(e) => setDia(e.target.value.replace(/\D/g, "").slice(0, 2))}
          placeholder="10"
        />
      </LinhaDeCampo>
      <LinhaDeCampo campos={campos} liga={liga} k="ativo" rotulo="Situação">
        <div className="fi-row fi-row--between">
          <span className="t-body-sm">{ativo ? "Ativas" : "Pausadas"}</span>
          <Switch checked={ativo} onChange={setAtivo} label="Ativas" />
        </div>
      </LinhaDeCampo>
      {erro && (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      )}
      <Button
        size="lg"
        block
        loading={ocupado}
        onClick={() => void aplicar()}
        data-testid="alterar-aplicar"
      >
        Alterar {itens.length} {itens.length === 1 ? "recorrência" : "recorrências"}
      </Button>
    </div>
  );
}

/** Uma linha do "alterar vários": a caixa liga o campo, e só o ligado é alterado. */
function LinhaDeCampo({
  campos,
  liga,
  k,
  rotulo,
  children,
}: {
  campos: Set<string>;
  liga: (k: string, on: boolean) => void;
  k: string;
  rotulo: string;
  children: ReactNode;
}) {
  return (
    <div className="fi-stack" style={{ gap: 6 }}>
      <label className="fi-row" style={{ gap: 8 }}>
        <input
          type="checkbox"
          checked={campos.has(k)}
          onChange={(e) => liga(k, e.target.checked)}
          data-testid={`alterar-${k}`}
        />
        <span className="fi-label">{rotulo}</span>
      </label>
      {campos.has(k) && children}
    </div>
  );
}

function FormRecorrente({
  rec,
  onClose,
  onSalvo,
}: {
  rec: Recorrente | null;
  onClose: () => void;
  onSalvo: () => void;
}) {
  const { contas, categorias } = useFinancas();
  const toast = useToast();
  const [descricao, setDescricao] = useState(rec?.descricao ?? "");
  const [valor, setValor] = useState(rec?.valor_cents ?? 0);
  const [tipo, setTipo] = useState<"entrada" | "saida">(rec?.tipo ?? "saida");
  const [catId, setCatId] = useState(rec?.category_id ?? "");
  const [contaId, setContaId] = useState(rec?.account_id ?? "");
  const [dia, setDia] = useState(rec ? String(rec.dia_do_mes) : "10");
  const [inicio, setInicio] = useState(rec?.inicio_mes ?? mesAtual());
  const [ativo, setAtivo] = useState(rec?.ativo ?? true);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [apagando, setApagando] = useState(false);
  const cats = useMemo(
    () => categorias.filter((c) => c.tipo === tipo && c.ativa && c.grupo !== "Sistema"),
    [categorias, tipo],
  );
  const contasUteis = useMemo(() => contas.filter((c) => c.ativa && c.tipo !== "bem"), [contas]);

  async function salvar() {
    const d = /^\d{1,2}$/.test(dia.trim()) ? +dia : NaN;
    if (!descricao.trim()) return setErro("Dê um nome (ex.: Conta de Luz).");
    if (valor <= 0) return setErro("Informe um valor maior que zero.");
    if (!catId) return setErro("Escolha a categoria.");
    if (!contaId) return setErro("Escolha a conta.");
    if (!(d >= 1 && d <= 31)) return setErro("O dia precisa estar entre 1 e 31.");
    setOcupado(true);
    setErro(null);
    try {
      await salvarRecorrente(rec?.id ?? null, {
        descricao: descricao.trim(),
        valor_cents: valor,
        tipo,
        category_id: catId,
        account_id: contaId,
        dia_do_mes: d,
        ativo,
        inicio_mes: inicio,
      });
      toast(rec ? "Recorrente atualizado" : "Recorrente criado");
      onSalvo();
      onClose();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }
  async function apagar() {
    if (!rec) return;
    setOcupado(true);
    try {
      await excluirRecorrente(rec.id);
      toast("Recorrente removido, com os previstos futuros (os já pagos continuam)");
      onSalvo();
      onClose();
    } catch (e) {
      setErro((e as Error).message);
      setOcupado(false);
    }
  }
  return (
    <div className="fi-stack" data-testid="form-recorrente">
      <Field label="Nome">
        <Input
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Ex.: Conta de Luz"
          maxLength={80}
        />
      </Field>
      <Segmented
        block
        value={tipo}
        onChange={(t) => {
          setTipo(t);
          setCatId("");
        }}
        options={[
          { value: "saida", label: "Saída" },
          { value: "entrada", label: "Entrada" },
        ]}
      />
      <Field
        label="Valor"
        hint="Se variar, ponha o valor médio e ajuste no lançamento de cada mês."
      >
        <ValorInput value={valor} onChange={setValor} />
      </Field>
      <Field label="Categoria">
        <Select value={catId} onChange={(e) => setCatId(e.target.value)}>
          <option value="">Escolher…</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </Select>
      </Field>
      <div className="fi-twocol fi-twocol--keep">
        <Field label="Conta">
          <Select value={contaId} onChange={(e) => setContaId(e.target.value)}>
            <option value="">Escolher…</option>
            <OpcoesContas contas={contasUteis} />
          </Select>
        </Field>
        <Field label="Todo dia">
          <Input
            inputMode="numeric"
            value={dia}
            onChange={(e) => setDia(e.target.value.replace(/\D/g, "").slice(0, 2))}
            placeholder="10"
          />
        </Field>
      </div>
      <Field label="Começa em" hint={`Primeiro mês a criar. Hoje: ${nomeDoMes(mesAtual())}.`}>
        <MonthField value={inicio} onChange={(e) => setInicio(e.target.value || mesAtual())} />
      </Field>
      <div className="fi-row fi-row--between">
        <span className="fi-label">Ativo</span>
        <Switch checked={ativo} onChange={setAtivo} label="Ativo" />
      </div>
      <p className="t-caption t-muted">
        Mudar valor, dia, categoria ou conta atualiza os previstos já criados (do mês atual em
        diante, ainda não pagos); os já pagos você edita em Lançamentos. Em meses curtos, o dia 31
        vale o último dia.
      </p>
      {erro && (
        <p className="fi-error-text" role="alert">
          {erro}
        </p>
      )}
      <Button size="lg" block loading={ocupado} onClick={() => void salvar()}>
        Salvar
      </Button>
      {rec && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => (apagando ? void apagar() : setApagando(true))}
        >
          {apagando ? "Toque de novo para remover" : "Remover recorrente"}
        </Button>
      )}
    </div>
  );
}
