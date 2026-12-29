"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { NovoCliente, type ClienteEscolhido } from "@/components/crm-simples/NovoCliente";
import {
  BotaoDeEscolha,
  CLASSE_DO_CARTAO,
  CartaoDeAviso,
  CartaoDeNumero,
  reais,
  telefoneNaTela,
} from "@/components/crm-simples/pecas";
import { RegistrarVenda } from "@/components/crm-simples/RegistrarVenda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { useClientesSimples } from "@/hooks/crm/useClientesSimples";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import {
  combinaComABusca,
  haQuantoTempo,
  ordenarClientes,
  passaNoFiltro,
  situacaoDoCliente,
  type ClienteSimples,
  type FiltroDeClientes,
  type OrdemDeClientes,
} from "@/lib/crm/clientes-simples";
import { linkDoWhatsapp } from "@/lib/leads/mensagem-de-prospeccao";
import { CurrencyDollar, Plus, UserPlus, WhatsappLogo } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const POR_VEZ = 50;
const ORDENS: Array<{ id: OrdemDeClientes; rotulo: string }> = [
  { id: "recentes", rotulo: "Mais recentes" },
  { id: "nome", rotulo: "Nome (A a Z)" },
  { id: "sumidos", rotulo: "Há mais tempo sem vir" },
  { id: "gastaram", rotulo: "Quem mais gastou" },
];

/** A LISTA: os números do dia a dia, os filtros prontos e um cliente por linha. */
export function ListaDeClientes() {
  const { recursos, dias_para_sumido: diasParaSumido } = useModeloDeCrm();
  const consulta = useClientesSimples();
  const [filtro, setFiltro] = useState<FiltroDeClientes>("todos");
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<OrdemDeClientes>("recentes");
  const [quantos, setQuantos] = useState(POR_VEZ);
  const [criando, setCriando] = useState(false);
  const [vendendo, setVendendo] = useState<{ cliente?: ClienteEscolhido } | null>(null);

  const dados = consulta.data;
  const hoje = dados?.hoje ?? "";
  const clientes = useMemo(() => dados?.clientes ?? [], [dados]);
  const contar = (f: FiltroDeClientes) =>
    clientes.filter((c) => passaNoFiltro(c, f, hoje, diasParaSumido)).length;
  const visiveis = useMemo(
    () =>
      ordenarClientes(
        clientes.filter(
          (c) => passaNoFiltro(c, filtro, hoje, diasParaSumido) && combinaComABusca(c, busca),
        ),
        ordem,
      ),
    [clientes, filtro, busca, ordem, hoje, diasParaSumido],
  );

  if (consulta.isLoading) return <CartaoDeAviso>Carregando seus clientes…</CartaoDeAviso>;
  if (!dados) {
    return (
      <CartaoDeAviso>
        <p>Não foi possível carregar os clientes.</p>
        <Button className="mt-3" variant="outline" onClick={() => void consulta.refetch()}>
          Tentar de novo
        </Button>
      </CartaoDeAviso>
    );
  }

  const podeEditar = dados.pode_editar;
  const vieramNoMes = clientes.filter((c) => c.ultima_visita?.slice(0, 7) === hoje.slice(0, 7));
  const filtros: Array<{ id: FiltroDeClientes; rotulo: string }> = [
    { id: "todos", rotulo: "Todos" },
    ...(recursos.contato
      ? [
          { id: "falaram" as const, rotulo: "Entraram em contato" },
          { id: "nao_falaram" as const, rotulo: "Não entraram em contato" },
        ]
      : []),
    ...(recursos.sumidos ? [{ id: "sumidos" as const, rotulo: "Sumidos" }] : []),
    { id: "nunca_vieram", rotulo: "Nunca vieram" },
    ...(podeEditar && contar("devendo") > 0
      ? [{ id: "devendo" as const, rotulo: "Falta pagar" }]
      : []),
  ];
  const escolher = (f: FiltroDeClientes) => {
    setFiltro(f);
    setQuantos(POR_VEZ);
  };

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <CartaoDeNumero rotulo="Clientes" valor={String(clientes.length)} />
        <CartaoDeNumero rotulo="Vieram este mês" valor={String(vieramNoMes.length)} />
        {recursos.sumidos ? (
          <CartaoDeNumero
            rotulo="Sumidos"
            valor={String(contar("sumidos"))}
            dica={`mais de ${diasParaSumido} dias sem vir`}
            ativo={filtro === "sumidos"}
            aoClicar={() => escolher(filtro === "sumidos" ? "todos" : "sumidos")}
          />
        ) : null}
        {podeEditar ? (
          <CartaoDeNumero rotulo="Recebido no mês" valor={reais(dados.recebido_no_mes_cents)} />
        ) : null}
      </div>

      <section className={cn(CLASSE_DO_CARTAO, "grid grid-cols-[minmax(0,1fr)] gap-3 p-3 sm:p-4")}>
        {podeEditar ? (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button type="button" className="min-h-11 px-3" onClick={() => setVendendo({})}>
              <Plus size={14} weight="bold" aria-hidden />
              Registrar venda
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 px-3"
              onClick={() => setCriando(true)}
            >
              <UserPlus size={16} aria-hidden />
              Novo cliente
            </Button>
            {recursos.importar ? (
              <Button asChild variant="ghost" className="col-span-2 min-h-11 px-3">
                <Link href="/app/clientes/importar">Importar planilha</Link>
              </Button>
            ) : null}
          </div>
        ) : null}
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <Input
            type="search"
            aria-label="Buscar cliente"
            placeholder="Buscar por nome ou telefone"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setQuantos(POR_VEZ);
            }}
          />
          <SeletorEmPopup
            rotulo="Ordenar"
            className="min-h-11 lg:min-h-10"
            valor={ordem}
            aoEscolher={(id) => setOrdem(id as OrdemDeClientes)}
            opcoes={ORDENS}
          />
        </div>
        <div className="flex min-w-0 gap-2 overflow-x-auto pb-1" role="group" aria-label="Mostrar">
          {filtros.map((f) => (
            <BotaoDeEscolha key={f.id} ativo={filtro === f.id} aoClicar={() => escolher(f.id)}>
              {f.rotulo} <span className="tabular-nums opacity-75">{contar(f.id)}</span>
            </BotaoDeEscolha>
          ))}
        </div>
      </section>

      {dados.lista_incompleta ? (
        <CartaoDeAviso>Mostrando os 5.000 clientes mais novos.</CartaoDeAviso>
      ) : null}

      {visiveis.length === 0 ? (
        <CartaoDeAviso>
          {clientes.length === 0
            ? "Sua lista está vazia. Comece por “Novo cliente”; quem chamar no WhatsApp entra aqui sozinho."
            : "Ninguém nesta busca."}
        </CartaoDeAviso>
      ) : (
        <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
          {visiveis.slice(0, quantos).map((c) => (
            <LinhaDoCliente
              key={c.id}
              cliente={c}
              hoje={hoje}
              podeEditar={podeEditar}
              aoVender={() => setVendendo({ cliente: { id: c.id, nome: c.nome } })}
            />
          ))}
        </ul>
      )}
      {visiveis.length > quantos ? (
        <Button
          type="button"
          variant="secondary"
          className="min-h-11 w-full"
          onClick={() => setQuantos((n) => n + POR_VEZ)}
        >
          Mostrar mais ({visiveis.length - quantos})
        </Button>
      ) : null}

      <NovoCliente
        aberto={criando}
        aoFechar={() => setCriando(false)}
        aoCriar={() => setCriando(false)}
      />
      {vendendo ? (
        <RegistrarVenda cliente={vendendo.cliente} hoje={hoje} aoFechar={() => setVendendo(null)} />
      ) : null}
    </div>
  );
}

function LinhaDoCliente({
  cliente: c,
  hoje,
  podeEditar,
  aoVender,
}: {
  cliente: ClienteSimples;
  hoje: string;
  podeEditar: boolean;
  aoVender: () => void;
}) {
  const { recursos, dias_para_sumido: diasParaSumido } = useModeloDeCrm();
  const sumido = recursos.sumidos && situacaoDoCliente(c, hoje, diasParaSumido) === "sumido";
  const temInbox = usePlanoAbre("/app/inbox");
  const conversa =
    temInbox && c.conversa_id ? `/app/inbox?id=${c.conversa_id}` : linkDoWhatsapp(c.telefone);
  const contato = c.ultimo_contato
    ? `Falou com você ${haQuantoTempo(c.ultimo_contato.slice(0, 10), hoje)}`
    : c.ja_chamamos
      ? "Você chamou, ainda não respondeu"
      : "Ainda não entrou em contato";
  return (
    <li className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border bg-card p-3 sm:flex-nowrap sm:px-4">
      <Link href={`/app/contacts/${c.id}`} className="group min-w-0 flex-1 basis-52">
        <span className="block text-base font-semibold break-words group-hover:underline">
          {c.nome}
        </span>
        <span className="block text-sm text-muted-foreground">
          {[
            c.telefone ? telefoneNaTela(c.telefone) : "Sem telefone",
            recursos.contato ? contato : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </Link>
      <div className="min-w-0 basis-full sm:basis-52">
        <p className={cn("text-sm font-medium", sumido && "text-warning-fg")}>
          {c.ultima_visita ? `Veio ${haQuantoTempo(c.ultima_visita, hoje)}` : "Ainda não veio"}
          {sumido ? " · sumido" : ""}
        </p>
        <p className="text-sm text-muted-foreground">
          {[
            c.visitas > 0 ? `${c.visitas} ${c.visitas === 1 ? "visita" : "visitas"}` : null,
            c.pago_cents > 0 ? `já gastou ${reais(c.pago_cents)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          {c.em_aberto_cents > 0 ? (
            <span className="block font-medium text-error-fg">
              Falta pagar {reais(c.em_aberto_cents)}
            </span>
          ) : null}
        </p>
      </div>
      <div className="flex shrink-0 basis-full gap-2 sm:basis-56 sm:justify-end">
        {conversa ? (
          <Button asChild variant="outline" className="min-h-11 flex-1 px-3 sm:flex-none">
            {c.conversa_id ? (
              <Link href={conversa}>
                <WhatsappLogo size={16} aria-hidden />
                Conversar
              </Link>
            ) : (
              <a href={conversa} target="_blank" rel="noopener noreferrer">
                <WhatsappLogo size={16} aria-hidden />
                Conversar
              </a>
            )}
          </Button>
        ) : null}
        {podeEditar ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1 px-3 sm:flex-none"
            aria-label={`Registrar venda para ${c.nome}`}
            onClick={aoVender}
          >
            <CurrencyDollar size={16} aria-hidden />
            Venda
          </Button>
        ) : null}
      </div>
    </li>
  );
}
