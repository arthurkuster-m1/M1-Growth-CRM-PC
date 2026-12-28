"use client";

import { useState } from "react";

import { TabelaComVisoes, comOpcoes, type CampoDaTabela } from "@/components/motor/TabelaComVisoes";
import type { ColunaDoMotor } from "@/components/motor/TabelaDoMotor";
import { useRotuloDaForma } from "@/hooks/financeiro/useTaxasDePagamento";
import { useVisoesDaTela } from "@/hooks/motor/useVisoesDaTela";
import {
  buscarParcelas,
  dataDaParcela,
  noRecorte,
  tipoDaVenda,
  totaisDasParcelas,
  type LinhaDeParcela,
  type Recorte,
  type Situacao,
} from "@/lib/financas/clientes";
import { mesCurto } from "@/lib/financas/formato";
import { aplicarConsulta } from "@/lib/motor/consulta";
import { CalendarBlank, CurrencyDollar, Tag, TextAa } from "@/lib/ui/icons";

import {
  Dia,
  Dinheiro,
  Pilula,
  SITUACOES,
  Texto,
  TotaisDaCarteira,
  quandoDaParcela,
} from "./pecas";
import { VISOES_DAS_PARCELAS } from "./visoes";

const texto = <TextAa size={14} aria-hidden />;
const data = <CalendarBlank size={14} aria-hidden />;

/** Todas as parcelas de todos os clientes, uma por linha, na mesma tabela estilo Notion. */
export function TabelaDeParcelas({
  linhas,
  hoje,
  recorteDoEndereco,
  situacao,
  aoMudarSituacao,
  aoGerir,
}: {
  linhas: readonly LinhaDeParcela[];
  hoje: string;
  recorteDoEndereco: Recorte | null;
  situacao: Situacao | null;
  aoMudarSituacao: (s: Situacao | null) => void;
  aoGerir: (parcela: string) => void;
}) {
  const visoes = useVisoesDaTela("financas-parcelas", VISOES_DAS_PARCELAS);
  const nomeDaForma = useRotuloDaForma();
  const [busca, setBusca] = useState("");

  const base = buscarParcelas(linhas, busca).filter(
    (l) => !recorteDoEndereco || noRecorte(l, [recorteDoEndereco]),
  );
  const formaDe = (l: LinhaDeParcela) => l.forma ?? l.venda.forma;
  const formas = [...new Set(linhas.flatMap((l) => formaDe(l) ?? []))];
  const mesDe = (l: LinhaDeParcela) => dataDaParcela(l).slice(0, 7);
  const meses = [...new Set(linhas.map(mesDe))].sort().reverse();
  const nomeDaParcela = (l: LinhaDeParcela) =>
    l.lancamento?.nota || l.venda.nome || (l.venda.avulsa ? "Entrada" : "Venda");

  const colunas: ColunaDoMotor<LinhaDeParcela>[] = [
    {
      id: "cliente",
      titulo: "Cliente",
      icone: texto,
      largura: 260,
      semOcultar: true,
      texto: (l) => l.venda.cliente,
      celula: (l) => (
        <button
          type="button"
          onClick={() => aoGerir(l.id)}
          title="Abrir a parcela"
          className="grid min-h-11 w-full min-w-0 content-center px-2 text-left text-sm hover:underline"
        >
          <span className="truncate font-semibold">{l.venda.cliente}</span>
          <span className="truncate text-muted-foreground">{quandoDaParcela(l)}</span>
        </button>
      ),
      total: (ls) => (
        <Texto>
          {ls.length} {ls.length === 1 ? "parcela" : "parcelas"}
        </Texto>
      ),
    },
    {
      id: "parcelas",
      titulo: "Situação",
      icone: <Tag size={14} aria-hidden />,
      largura: 150,
      celula: (l) => <Pilula opcoes={SITUACOES} id={l.situacao} />,
    },
    {
      id: "valor",
      titulo: "Valor",
      icone: <CurrencyDollar size={14} aria-hidden />,
      largura: 140,
      celula: (l) => (
        <Dinheiro
          valor={l.amount_cents}
          cor={l.situacao === "cancelada" ? "text-text-subtle line-through" : "font-semibold"}
        />
      ),
      total: (ls) => {
        const t = totaisDasParcelas(ls);
        return <Dinheiro valor={t.recebido + t.aReceber + t.vencido} />;
      },
    },
    {
      id: "vencimento",
      titulo: "Vencimento",
      icone: data,
      largura: 150,
      celula: (l) => <Dia dia={l.due_on} />,
    },
    {
      id: "paga_em",
      titulo: "Paga em",
      icone: data,
      largura: 150,
      celula: (l) => <Dia dia={l.situacao === "recebida" ? dataDaParcela(l) : null} />,
    },
    {
      id: "venda",
      titulo: "Venda",
      icone: texto,
      largura: 240,
      celula: (l) => <Texto>{nomeDaParcela(l)}</Texto>,
    },
    {
      id: "posicao",
      titulo: "Parcela",
      icone: texto,
      largura: 120,
      celula: (l) => <Texto>{l.posicao}</Texto>,
    },
    {
      id: "tipo",
      titulo: "Tipo da venda",
      icone: texto,
      largura: 200,
      padrao: false,
      celula: (l) => <Texto>{tipoDaVenda(l.venda)}</Texto>,
    },
    {
      id: "forma",
      titulo: "Forma de pagamento",
      icone: texto,
      largura: 190,
      celula: (l) => <Texto>{formaDe(l) ? nomeDaForma(formaDe(l)!) : null}</Texto>,
    },
    {
      id: "telefone",
      titulo: "Telefone",
      icone: texto,
      largura: 170,
      padrao: false,
      celula: (l) => <Texto>{l.venda.telefone}</Texto>,
    },
  ];
  const campos: CampoDaTabela<LinhaDeParcela>[] = [
    { id: "cliente", titulo: "Cliente", tipo: "texto", valorDe: (l) => l.venda.cliente },
    {
      id: "parcelas",
      titulo: "Situação",
      tipo: "multi",
      opcoes: SITUACOES,
      valorDe: (l) => [l.situacao],
    },
    {
      id: "meses",
      titulo: "Mês",
      tipo: "multi",
      opcoes: meses.map((m) => ({ id: m, rotulo: mesCurto(m) })),
      valorDe: (l) => [mesDe(l)],
    },
    { id: "valor", titulo: "Valor", tipo: "numero", valorDe: (l) => l.amount_cents / 100 },
    // Quando entrou ou, se ainda não entrou, quando vence.
    { id: "data", titulo: "Data (paga ou a vencer)", tipo: "data", valorDe: dataDaParcela },
    { id: "vencimento", titulo: "Vencimento", tipo: "data", valorDe: (l) => l.due_on },
    {
      id: "paga_em",
      titulo: "Paga em",
      tipo: "data",
      valorDe: (l) => (l.situacao === "recebida" ? dataDaParcela(l) : null),
    },
    { id: "venda", titulo: "Venda", tipo: "texto", valorDe: nomeDaParcela },
    {
      id: "tipo",
      titulo: "Tipo da venda",
      tipo: "texto",
      valorDe: (l) => tipoDaVenda(l.venda),
    },
    {
      id: "forma",
      titulo: "Forma de pagamento",
      tipo: "opcao",
      opcoes: formas.map((f) => ({ id: f, rotulo: nomeDaForma(f) })),
      valorDe: formaDe,
    },
    { id: "telefone", titulo: "Telefone", tipo: "texto", valorDe: (l) => l.venda.telefone },
  ];

  const contadas = aplicarConsulta(
    base,
    comOpcoes(campos),
    { filtros: visoes.preferencias.filtros },
    { hoje },
  ).linhas;

  return (
    <>
      <TotaisDaCarteira
        totais={totaisDasParcelas(contadas)}
        situacao={situacao}
        aoEscolher={aoMudarSituacao}
      />
      <div className="fi-fora grid min-w-0 grid-cols-1 gap-3" data-testid="todas-as-parcelas">
        <TabelaComVisoes
          visoes={visoes}
          linhas={situacao ? base.filter((l) => l.situacao === situacao) : base}
          idDe={(l) => l.id}
          colunas={colunas}
          campos={campos}
          hoje={hoje}
          busca={{
            valor: busca,
            aoMudar: setBusca,
            placeholder: "Cliente, telefone, venda ou produto",
          }}
          rotuloDaTabela="Parcelas"
          vazio="Nenhuma parcela bate com os filtros escolhidos."
        />
      </div>
    </>
  );
}
