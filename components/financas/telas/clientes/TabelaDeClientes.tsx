"use client";

import { useState } from "react";

import { brl } from "@/components/financas/kit";
import { Link, useNavigate } from "@/components/financas/rota";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { TabelaComVisoes, comOpcoes, type CampoDaTabela } from "@/components/motor/TabelaComVisoes";
import type { ColunaDoMotor, LinhaFilha } from "@/components/motor/TabelaDoMotor";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAssignableMembers } from "@/hooks/inbox/useAssignableMembers";
import { useVisoesDaTela } from "@/hooks/motor/useVisoesDaTela";
import { useRotuloDaForma } from "@/hooks/financeiro/useTaxasDePagamento";
import {
  buscarParcelas,
  dataDaParcela,
  fichasDosClientes,
  tipoDaVenda,
  vendasDaFicha,
  type FichaDoCliente,
  type LinhaDeParcela,
  type Recorte,
  type Situacao,
} from "@/lib/financas/clientes";
import { mesCurto } from "@/lib/financas/formato";
import { aplicarConsulta } from "@/lib/motor/consulta";
import {
  CalendarBlank,
  CaretRight,
  CurrencyDollar,
  DotsThree,
  Hash,
  Plus,
  Rows,
  Tag,
  TextAa,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { pedirNovaVenda } from "@/lib/vendas-cliente";

import {
  Dia,
  Dinheiro,
  Pilula,
  SITUACOES,
  STATUS,
  TIPOS,
  Texto,
  TotaisDaCarteira,
  quandoDaParcela,
  recortesDosFiltros,
} from "./pecas";
import { VISOES_DOS_CLIENTES, type ColunaDosClientes } from "./visoes";

const I = {
  dinheiro: <CurrencyDollar size={14} aria-hidden />,
  data: <CalendarBlank size={14} aria-hidden />,
  numero: <Hash size={14} aria-hidden />,
  texto: <TextAa size={14} aria-hidden />,
  opcao: <Tag size={14} aria-hidden />,
};
const dias = (n: number | null) => (n === null ? null : `${n} ${n === 1 ? "dia" : "dias"}`);
const somar = (fs: readonly FichaDoCliente[], f: (x: FichaDoCliente) => number | null) =>
  fs.reduce((t, x) => t + (f(x) ?? 0), 0);

/**
 * Um cliente por linha (o item mãe), nas mesmas tabelas estilo Notion do CRM; aberto, mostra embaixo
 * as vendas dele e as parcelas (os itens filhos), nas mesmas colunas.
 */
export function TabelaDeClientes({
  linhas,
  hoje,
  cliente,
  recorteDoEndereco,
  situacao,
  parcelaEmDestaque,
  aoMudarSituacao,
  aoGerir,
  aoAbrirVenda,
}: {
  linhas: readonly LinhaDeParcela[];
  hoje: string;
  /** Só este cliente, já aberto. */
  cliente: string | null;
  recorteDoEndereco: Recorte | null;
  situacao: Situacao | null;
  parcelaEmDestaque: string | null;
  aoMudarSituacao: (s: Situacao | null) => void;
  aoGerir: (parcela: string) => void;
  aoAbrirVenda: (venda: string) => void;
}) {
  const visoes = useVisoesDaTela("financas-clientes", VISOES_DOS_CLIENTES);
  const navegar = useNavigate();
  const nomeDaForma = useRotuloDaForma();
  const equipe = useAssignableMembers(true).data ?? [];
  const [busca, setBusca] = useState("");
  const [abertos, setAbertos] = useState<Readonly<Record<string, boolean>>>({});
  const estaAberto = (id: string) => abertos[id] ?? id === cliente;

  const doCliente = cliente ? linhas.filter((l) => l.venda.contact_id === cliente) : linhas;
  // A busca escolhe os clientes; as parcelas deles continuam todas ali.
  const achados = new Set(buscarParcelas(doCliente, busca).map((l) => l.venda.contact_id));
  const base = busca.trim() ? doCliente.filter((l) => achados.has(l.venda.contact_id)) : doCliente;
  const recortes = [
    ...(cliente ? [] : recortesDosFiltros(visoes.preferencias.filtros)),
    ...(recorteDoEndereco ? [recorteDoEndereco] : []),
  ];
  const semSituacao = fichasDosClientes(base, hoje, recortes);
  const fichas = situacao
    ? fichasDosClientes(base, hoje, [...recortes, { situacoes: [situacao] }])
    : semSituacao;

  const mesesQueExistem = [...new Set(semSituacao.flatMap((c) => c.meses))].sort().reverse();
  const nomeDe = (id: string | null | undefined) =>
    (id && equipe.find((m) => m.user_id === id)?.full_name) || "";
  const responsaveis = [...new Set(semSituacao.map((c) => c.perfil?.responsavel_id ?? ""))].filter(
    Boolean,
  );
  const etiquetas = [...new Set(semSituacao.flatMap((c) => c.perfil?.etiquetas ?? []))].sort();
  const formas = [...new Set(semSituacao.flatMap((c) => c.formas))];

  /** Uma coluna e o campo dela, declarados juntos: o que se vê é o que se filtra e ordena. */
  type Definicao = Omit<ColunaDoMotor<FichaDoCliente>, "id"> &
    Pick<
      CampoDaTabela<FichaDoCliente>,
      "tipo" | "valorDe" | "opcoes" | "daEquipe" | "rotuloDoValor"
    >;
  const dinheiro = (
    titulo: string,
    valor: (c: FichaDoCliente) => number | null,
    largura = 140,
    cor?: string,
    somaNoFim = true,
  ): Definicao => ({
    titulo,
    icone: I.dinheiro,
    largura,
    tipo: "numero",
    valorDe: (c) => {
      const v = valor(c);
      return v === null ? null : v / 100;
    },
    rotuloDoValor: (v) => brl(Math.round(Number(v) * 100)),
    celula: (c) => <Dinheiro valor={valor(c)} cor={cor} />,
    ...(somaNoFim
      ? { total: (cs: readonly FichaDoCliente[]) => <Dinheiro valor={somar(cs, valor)} /> }
      : {}),
  });
  const data = (
    titulo: string,
    valor: (c: FichaDoCliente) => string | null,
    cor?: (c: FichaDoCliente) => string | undefined,
  ): Definicao => ({
    titulo,
    icone: I.data,
    largura: 160,
    tipo: "data",
    valorDe: valor,
    celula: (c) => <Dia dia={valor(c)} cor={cor?.(c)} />,
  });
  const numero = (
    titulo: string,
    valor: (c: FichaDoCliente) => number | null,
    mostrar: (n: number | null) => string | null = (n) => (n === null ? null : String(n)),
    largura = 140,
  ): Definicao => ({
    titulo,
    icone: I.numero,
    largura,
    tipo: "numero",
    valorDe: valor,
    celula: (c) => <Texto>{mostrar(valor(c))}</Texto>,
  });
  const texto = (
    titulo: string,
    valor: (c: FichaDoCliente) => string,
    largura = 170,
  ): Definicao => ({
    titulo,
    icone: I.texto,
    largura,
    tipo: "texto",
    valorDe: valor,
    celula: (c) => <Texto>{valor(c)}</Texto>,
  });

  const definicoes: Record<ColunaDosClientes, Definicao> = {
    cliente: {
      titulo: "Cliente",
      icone: I.texto,
      largura: 290,
      semOcultar: true,
      tipo: "texto",
      valorDe: (c) => c.nome,
      texto: (c) => c.nome,
      celula: (c) => {
        const aberto = estaAberto(c.contact_id);
        return (
          <button
            type="button"
            aria-expanded={aberto}
            onClick={() => setAbertos((a) => ({ ...a, [c.contact_id]: !aberto }))}
            className="flex min-h-11 w-full min-w-0 items-center gap-1.5 px-1 text-left md:min-h-9"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted-foreground group-hover:bg-secondary">
              <CaretRight
                size={14}
                weight="bold"
                aria-hidden
                className={cn("transition-transform", aberto && "rotate-90")}
              />
            </span>
            <span className="min-w-0 truncate text-sm font-semibold">{c.nome}</span>
            <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground tabular-nums">
              {c.parcelas.length}
              <span className="sr-only"> {c.parcelas.length === 1 ? "parcela" : "parcelas"}</span>
            </span>
          </button>
        );
      },
      total: (cs) => (
        <Texto>
          {cs.length} {cs.length === 1 ? "cliente" : "clientes"}
        </Texto>
      ),
    },
    status: {
      titulo: "Status",
      icone: I.opcao,
      largura: 160,
      tipo: "opcao",
      opcoes: STATUS,
      valorDe: (c) => c.status,
      celula: (c) => <Pilula opcoes={STATUS} id={c.status} />,
    },
    tipo: {
      titulo: "Como paga",
      icone: I.opcao,
      largura: 190,
      tipo: "opcao",
      opcoes: TIPOS,
      valorDe: (c) => c.tipo,
      celula: (c) => <Pilula opcoes={TIPOS} id={c.tipo} />,
    },
    a_receber: dinheiro("A receber", (c) => c.aReceber),
    vencido: dinheiro("Vencido", (c) => c.vencido, 140, "font-semibold text-error-fg"),
    recebido: dinheiro("Recebido", (c) => c.recebido, 140, "text-success-fg"),
    ltv: dinheiro("LTV", (c) => c.ltv),
    meses_ativos: numero("Meses ativos", (c) => c.mesesAtivos),
    ticket_mensal: dinheiro("Ticket médio por mês", (c) => c.ticketMensal, 190, undefined, false),
    mrr: dinheiro("Mensalidade (MRR)", (c) => c.mrr, 180),
    proxima: data(
      "Próxima parcela",
      (c) => c.proxima?.due_on ?? null,
      (c) => (c.proxima?.situacao === "vencida" ? "font-semibold text-error-fg" : undefined),
    ),
    ultimo_pagamento: data("Último pagamento", (c) => c.ultimoPagamento),
    valor_da_proxima: dinheiro("Valor da próxima", (c) => c.proxima?.amount_cents ?? null, 160),
    dias_de_atraso: numero("Atraso", (c) => c.diasDeAtraso, dias, 120),
    pagas: numero("Parcelas pagas", (c) => c.pagas, undefined, 150),
    pagas_em_dia: numero(
      "Pagas em dia",
      (c) => c.pagasEmDia,
      (n) => (n === null ? null : `${n}%`),
    ),
    ltv_previsto: dinheiro("LTV previsto", (c) => c.ltvPrevisto),
    contrato_ate: data("Contrato até", (c) => c.contratoAte),
    compras: numero("Compras", (c) => c.compras, undefined, 120),
    valor_por_compra: dinheiro("Valor por compra", (c) => c.valorPorCompra, 170, undefined, false),
    dias_sem_pagar: numero("Sem pagar há", (c) => c.diasSemPagar, dias),
    volta_a_cada: numero("Volta a cada", (c) => c.voltaACada, dias),
    retorno_esperado: data(
      "Retorno esperado",
      (c) => c.retornoEsperado,
      (c) => (c.status === "hora_de_voltar" ? "font-semibold text-warning-fg" : undefined),
    ),
    proximo_agendamento: data("Próximo horário", (c) => c.perfil?.proximo_agendamento ?? null),
    cliente_desde: data("Cliente desde", (c) => c.primeiroPagamento),
    vendas: texto("Vendas", (c) => c.vendas.join(", "), 220),
    forma: {
      titulo: "Forma de pagamento",
      icone: I.texto,
      largura: 190,
      tipo: "multi",
      opcoes: formas.map((f) => ({ id: f, rotulo: nomeDaForma(f) })),
      valorDe: (c) => c.formas,
      celula: (c) => <Texto>{c.formas.map(nomeDaForma).join(", ")}</Texto>,
    },
    telefone: texto("Telefone", (c) => c.telefone ?? ""),
    etiquetas: {
      titulo: "Etiquetas",
      icone: I.opcao,
      largura: 200,
      tipo: "multi",
      opcoes: etiquetas.map((e) => ({ id: e, rotulo: e })),
      valorDe: (c) => c.perfil?.etiquetas ?? [],
      celula: (c) => (
        <span className="flex min-w-0 flex-wrap gap-1 px-2">
          {c.perfil?.etiquetas.length
            ? c.perfil.etiquetas.map((e) => (
                <Etiqueta key={e} cor="gray">
                  {e}
                </Etiqueta>
              ))
            : "—"}
        </span>
      ),
    },
    origem: texto("Origem", (c) => c.perfil?.origem ?? ""),
    responsavel: {
      titulo: "Responsável",
      icone: I.texto,
      largura: 170,
      tipo: "pessoa",
      daEquipe: true,
      opcoes: responsaveis.map((id) => ({ id, rotulo: nomeDe(id) || "Fora da equipe" })),
      valorDe: (c) => c.perfil?.responsavel_id ?? null,
      celula: (c) => <Texto>{nomeDe(c.perfil?.responsavel_id)}</Texto>,
    },
  };
  // "2 de 6" na célula, mas o número de pagas é o que se filtra e ordena.
  definicoes.pagas.celula = (c) => (
    <Texto>{c.totalDeParcelas ? `${c.pagas} de ${c.totalDeParcelas}` : null}</Texto>
  );

  const pares = Object.entries(definicoes) as Array<[ColunaDosClientes, Definicao]>;
  const colunas: ColunaDoMotor<FichaDoCliente>[] = pares.map(([id, d]) => ({ id, ...d }));
  const campos: CampoDaTabela<FichaDoCliente>[] = [
    ...pares.map(([id, { titulo, tipo, valorDe, opcoes, daEquipe, rotuloDoValor }]) => ({
      id,
      titulo,
      tipo,
      valorDe,
      ...(opcoes ? { opcoes } : {}),
      ...(daEquipe ? { daEquipe } : {}),
      ...(rotuloDoValor ? { rotuloDoValor } : {}),
    })),
    {
      id: "meses",
      titulo: "Mês",
      tipo: "multi",
      opcoes: mesesQueExistem.map((m) => ({ id: m, rotulo: mesCurto(m) })),
      valorDe: (c) => c.meses,
    },
    {
      id: "parcelas",
      titulo: "Situação das parcelas",
      tipo: "multi",
      opcoes: SITUACOES,
      valorDe: (c) => c.situacoes,
    },
  ];

  // Os totais ignoram o próprio total escolhido: são eles que escolhem.
  const contadas = cliente
    ? semSituacao
    : aplicarConsulta(
        semSituacao,
        comOpcoes(campos),
        { filtros: visoes.preferencias.filtros },
        { hoje },
      ).linhas;
  const mrr = somar(contadas, (c) => c.mrr);
  const pagantes = contadas.filter((c) => c.ltv > 0);

  function filhas(c: FichaDoCliente): LinhaFilha[] | null {
    if (!estaAberto(c.contact_id)) return null;
    const todas = base.filter((l) => l.venda.contact_id === c.contact_id);
    return [
      ...vendasDaFicha(c.parcelas, todas).flatMap(({ venda, parcelas, pagas, vivas }) => [
        {
          id: `venda:${venda.id}`,
          faixa: (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pr-3 pl-4 md:pl-12">
              <div className="min-w-0 flex-1 basis-52 text-sm">
                <p className="font-semibold break-words">{venda.nome || "Venda"}</p>
                <p className="text-muted-foreground">
                  {tipoDaVenda(venda)}
                  {vivas > 1 && !venda.avulsa ? ` · ${pagas} de ${vivas} pagas` : ""}
                </p>
                {venda.nota ? (
                  <p className="break-words whitespace-pre-line">{venda.nota}</p>
                ) : null}
              </div>
              {venda.avulsa ? null : (
                <button
                  type="button"
                  onClick={() => aoAbrirVenda(venda.id)}
                  className="min-h-11 rounded-xl border bg-card px-3 text-sm font-medium hover:bg-secondary md:min-h-9"
                >
                  Editar a venda
                </button>
              )}
            </div>
          ),
        },
        ...parcelas.map((l) => linhaDaParcela(l)),
      ]),
      {
        id: `nova:${c.contact_id}`,
        faixa: (
          <div className="flex flex-wrap gap-x-5 pl-4 text-sm md:pl-12">
            <button
              type="button"
              onClick={() => pedirNovaVenda({ cliente: { id: c.contact_id, nome: c.nome } })}
              className="flex min-h-11 items-center gap-2 font-medium text-primary hover:underline md:min-h-10"
            >
              <Plus size={14} aria-hidden />
              Nova venda para este cliente
            </button>
            <Link
              to={`/financas/lancar?tipo=entrada&cliente=${c.contact_id}`}
              className="flex min-h-11 items-center text-muted-foreground hover:text-foreground md:min-h-10"
            >
              Lançar entrada deste cliente
            </Link>
          </div>
        ),
      },
    ];
  }

  function linhaDaParcela(l: LinhaDeParcela): LinhaFilha {
    const riscada = l.situacao === "cancelada" ? "text-text-subtle line-through" : undefined;
    const valor = <Dinheiro valor={l.amount_cents} cor={riscada} />;
    const forma = l.forma ?? l.venda.forma;
    const aberta = l.situacao === "vencida" || l.situacao === "a_receber";
    const celulas: Partial<Record<ColunaDosClientes, React.ReactNode>> = {
      cliente: (
        // O clique sobe para a linha inteira, que abre a parcela.
        <button
          type="button"
          className="grid min-h-11 w-full min-w-0 content-center py-1 pr-2 pl-5 text-left text-sm md:pl-9"
        >
          <span className="font-medium break-words">
            {l.lancamento
              ? l.lancamento.nota || "Entrada"
              : l.posicao
                ? `Parcela ${l.posicao}`
                : l.venda.parcelas.length > 1
                  ? `Parcela ${l.number}`
                  : "Parcela única"}
          </span>
          <span className="text-muted-foreground">
            {quandoDaParcela(l)} · {brl(l.amount_cents)}
          </span>
        </button>
      ),
      status: <Pilula opcoes={SITUACOES} id={l.situacao} />,
      ...(l.situacao === "recebida" ? { recebido: valor, ltv: valor } : {}),
      ...(l.situacao === "a_receber" ? { a_receber: valor } : {}),
      ...(l.situacao === "vencida" ? { vencido: valor } : {}),
      ...(aberta ? { proxima: <Dia dia={l.due_on} />, valor_da_proxima: valor } : {}),
      ...(l.situacao === "recebida" ? { ultimo_pagamento: <Dia dia={dataDaParcela(l)} /> } : {}),
      ...(forma ? { forma: <Texto>{nomeDaForma(forma)}</Texto> } : {}),
    };
    return {
      id: l.id,
      celulas,
      destaque: l.id === parcelaEmDestaque,
      aoClicar: () => aoGerir(l.id),
    };
  }

  const todosAbertos = fichas.length > 0 && fichas.every((c) => estaAberto(c.contact_id));

  return (
    <>
      <TotaisDaCarteira
        totais={{
          recebido: somar(contadas, (c) => c.recebido),
          aReceber: somar(contadas, (c) => c.aReceber),
          vencido: somar(contadas, (c) => c.vencido),
        }}
        situacao={situacao}
        aoEscolher={aoMudarSituacao}
        extra={
          mrr > 0
            ? { rotulo: "Mensalidades por mês (MRR)", valor: brl(mrr) }
            : {
                rotulo: "LTV médio por cliente",
                valor: pagantes.length
                  ? brl(Math.round(somar(pagantes, (c) => c.ltv) / pagantes.length))
                  : "—",
              }
        }
      />
      <div className="fi-fora grid min-w-0 grid-cols-1 gap-3" data-testid="clientes-das-financas">
        <TabelaComVisoes
          visoes={visoes}
          linhas={fichas}
          idDe={(c) => c.contact_id}
          colunas={colunas}
          campos={campos}
          hoje={hoje}
          soTabela={Boolean(cliente)}
          busca={{
            valor: busca,
            aoMudar: setBusca,
            placeholder: "Cliente, telefone, venda ou produto",
          }}
          rotuloDaTabela="Clientes"
          vazio={
            cliente && !situacao
              ? "Este cliente ainda não tem parcelas."
              : "Nenhum cliente bate com os filtros escolhidos."
          }
          filhasDe={filhas}
          fimDoCabecalho={
            <button
              type="button"
              aria-label={todosAbertos ? "Fechar todos os clientes" : "Abrir todos os clientes"}
              title={todosAbertos ? "Fechar todos os clientes" : "Abrir todos os clientes"}
              onClick={() =>
                setAbertos(Object.fromEntries(fichas.map((c) => [c.contact_id, !todosAbertos])))
              }
              className="grid h-9 w-9 place-items-center rounded-lg hover:bg-secondary hover:text-foreground"
            >
              <Rows size={16} aria-hidden />
            </button>
          }
          acoesDaLinha={(c) => (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Mais opções de ${c.nome}`}
                  className="grid h-11 w-11 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground md:h-8 md:w-8"
                >
                  <DotsThree size={18} weight="bold" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="[&>*]:min-h-11 md:[&>*]:min-h-9">
                <DropdownMenuItem
                  onSelect={() => pedirNovaVenda({ cliente: { id: c.contact_id, nome: c.nome } })}
                >
                  Nova venda
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => navegar(`/financas/lancar?tipo=entrada&cliente=${c.contact_id}`)}
                >
                  Lançar entrada
                </DropdownMenuItem>
                {cliente ? null : (
                  <DropdownMenuItem
                    onSelect={() => navegar(`/financas/clientes?cliente=${c.contact_id}`)}
                  >
                    Ver só este cliente
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => navegar(`/app/contacts/${c.contact_id}`)}>
                  Abrir a ficha no CRM
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        />
      </div>
    </>
  );
}
